import {
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type DOMAttributes,
    type KeyboardEvent as ReactKeyboardEvent,
    type ReactNode,
} from 'react';
import type { Editor, JSONContent } from '@tiptap/core';
import type { EditorView } from '@tiptap/pm/view';
import { EditorContent, useEditor } from '@tiptap/react';
import { exitSuggestion } from '@tiptap/suggestion';

import ScrollArea from '../components/ScrollArea/ScrollArea';
import { setNativeValue } from '../helpers/nativeValue';
import {
    FIXED_TOOLBAR,
    FLOATING_TOOLBAR,
    SLASH_COMMANDS,
    type EditorCommand,
    type ToolbarItem,
} from './commands';
import { createEditing } from './editing';
import EditorToolbar from './EditorToolbar';
import FloatingMenu, { MENU_KEY } from './FloatingMenu';
import { parseMarkdown, removeUnsafeLinks, serializeMarkdown } from './markup';
import { SLASH_KEY, type SlashRender } from './slashCommands';
import { APP_CONTENT, readText } from './textLimit';
import SlashMenu, { rowId, type SlashState } from './SlashMenu';

// Everything that needs the Tiptap editor lives in this module and its imports, so TextField loads them as one chunk.

// ProseMirror skips an event that the consumer prevents, as a text area does, for each event that changes the text.
const DOM_EVENTS = {
    keydown: () => false,
    paste: () => false,
    cut: () => false,
    copy: () => false,
    drop: () => false,
    dragstart: () => false,
};

type Handlers = Omit<
    DOMAttributes<HTMLDivElement>,
    'children' | 'dangerouslySetInnerHTML'
>;

/** A value of the editor: markdown, or a Tiptap document. */
export type RichValue = JSONContent | string;

type Format = 'markdown' | 'doc';

type RichEditorProps = {
    format: Format;
    value: RichValue | undefined;
    defaultValue: RichValue | undefined;
    onValueChange: (value: RichValue) => void;
    /** Gets the text as TextField.Count counts it, on each change. */
    onTextChange: (text: string) => void;
    onEditorChange: (editor: Editor | null) => void;
    /** The hidden text area that a Field checks and a form sends. The editor writes its value there. */
    control: HTMLTextAreaElement | null;
    editable: boolean;
    /** The attributes of the editable element, like its id, its name and its state. */
    attributes: Record<string, string>;
    placeholder: string | undefined;
    maxLength: number | undefined;
    menu: 'fixed' | 'floating' | 'none';
    /** The parts of the menu. Without it, each menu has its own default. */
    toolbar: readonly ToolbarItem[] | undefined;
    /** The commands of the slash menu, or `true` for the default ones. */
    slashCommands: boolean | readonly EditorCommand[];
    /** The name of the formatting toolbar. */
    menuLabel: string;
    /** The schemes of app links that a link can use, like `music:`. */
    linkSchemes: readonly string[];
    /** Puts the caret at the end of the text once the editor loads. */
    autoFocus: boolean;
    /** The consumer's event handlers, which listen around the editable element. */
    handlers: Handlers;
    /** The floating label, which rests on the first line of the text. */
    children?: ReactNode;
};

/** The Tiptap editor of TextField, with the schema that Text reads, its menus and its slash commands. */
export default function RichEditor({
    format,
    value,
    defaultValue,
    onValueChange,
    onTextChange,
    onEditorChange,
    control,
    editable,
    attributes,
    placeholder,
    maxLength,
    menu,
    toolbar,
    slashCommands,
    menuLabel,
    linkSchemes,
    autoFocus,
    handlers,
    children,
}: RichEditorProps) {
    const listId = useId();
    const toolbarRef = useRef<HTMLDivElement | null>(null);
    const [slash, setSlash] = useState<SlashState | null>(null);
    // Each edit counts, so the controlled value is checked again even when the app keeps the same value.
    const [edits, setEdits] = useState(0);
    const appValue = useRef(value);
    const slashOn = slashCommands !== false;
    const commands =
        slashCommands === true ? SLASH_COMMANDS : slashCommands || [];
    // The first value comes back when the form resets.
    const [initial] = useState(() => toDoc(value ?? defaultValue, linkSchemes));
    // A new limit or slash setting makes a new editor, and it starts from the latest document.
    const content = useRef<JSONContent | null>(initial);
    // A blur after an edit fires a change event, as a native field does, so a Field shows its errors then.
    const valueAtFocus = useRef('');
    // The editor keeps the callbacks of its first render, so they read the latest props and state from here.
    // A layout effect updates the ref before the browser can send the editor another event.
    const latest = useRef({
        format,
        value,
        onValueChange,
        onTextChange,
        control,
        placeholder,
        slash,
        commands,
    });
    useLayoutEffect(() => {
        latest.current = {
            format,
            value,
            onValueChange,
            onTextChange,
            control,
            placeholder,
            slash,
            commands,
        };
    });

    // The plugin tells React what to show, and React draws the list.
    const renderSlash: SlashRender = () => ({
        onStart: (props) => setSlash({ props, active: 0 }),
        onUpdate: (props) => setSlash({ props, active: 0 }),
        onExit: () => setSlash(null),
        onKeyDown: ({ event, view }) =>
            chooseWithKeys(event, view, latest.current.slash, setSlash),
    });

    const editor = useEditor(
        {
            extensions: createEditing({
                placeholder: () => latest.current.placeholder ?? '',
                maxLength,
                renderSlash: slashOn ? renderSlash : undefined,
                slashCommands: () => latest.current.commands,
                linkSchemes,
            }),
            content: content.current,
            editable,
            editorProps: { attributes, handleDOMEvents: DOM_EVENTS },
            autofocus: autoFocus && 'end',
            shouldRerenderOnTransaction: false,
            onCreate: ({ editor: created }) =>
                latest.current.onTextChange(readText(created.state.doc)),
            onUpdate: ({ editor: changed }) => {
                const { format: now, control: area } = latest.current;
                const doc = changed.getJSON();
                content.current = doc;
                const next = now === 'markdown' ? serializeMarkdown(doc) : doc;
                writeControl(area, toFormText(changed.isEmpty, next), 'input');
                latest.current.onTextChange(readText(changed.state.doc));
                latest.current.onValueChange(next);
                setEdits((count) => count + 1);
            },
            onFocus: ({ editor: focused }) => {
                valueAtFocus.current = serialize(
                    focused,
                    latest.current.format
                );
            },
            onBlur: ({ editor: blurred }) => {
                const { format: now, control: area } = latest.current;
                const serialized = serialize(blurred, now);
                if (serialized === valueAtFocus.current) return;
                writeControl(area, serialized, 'change');
            },
        },
        // The limit, the slash menu and the link rule are plugins, so a change needs a new editor.
        [maxLength, slashOn, linkSchemes]
    );

    useEffect(() => {
        onEditorChange(editor);
        return () => onEditorChange(null);
    }, [editor, onEditorChange]);

    useEffect(() => {
        editor.setEditable(editable, false);
        // An empty transaction tells the toolbar, and it isn't an edit, so no value or history changes.
        editor.view.dispatch(editor.state.tr.setMeta('addToHistory', false));
    }, [editor, editable]);

    // The editor removes unsafe links from the first value, so the form sends the document that the editor shows.
    useEffect(() => {
        writeControl(control, serialize(editor, format), null);
    }, [editor, control, format]);

    // While the slash menu is open, the text points at the row that Enter chooses, as a combobox does.
    const allAttributes = slash
        ? {
              ...attributes,
              'aria-controls': listId,
              'aria-activedescendant': rowId(listId, slash.active),
          }
        : attributes;
    // The attributes are a new object on each render, so their text decides when they changed.
    const attributesKey = JSON.stringify(allAttributes);
    useEffect(() => {
        const next: Record<string, string> = JSON.parse(attributesKey);
        // The options replace all of the editor's props, so the event handlers go in again.
        editor.setOptions({
            editorProps: { attributes: next, handleDOMEvents: DOM_EVENTS },
        });
    }, [editor, attributesKey]);

    // A value from the app replaces the content, unless it is the value that the editor just sent.
    // An app that refuses an edit keeps its old value, so the content goes back to that value.
    useEffect(() => {
        // The app kept its value through an edit, so it refused that edit.
        const refused = edits > 0 && value === appValue.current;
        appValue.current = value;
        if (value === undefined) return;
        if (isSameValue(readValue(editor, format), value)) return;
        setAppContent(editor, toDoc(value, linkSchemes));
        content.current = editor.getJSON();
        // The refused text fired an input event, so the restored text fires one too, and the Field checks it again.
        writeControl(
            control,
            serialize(editor, format),
            refused ? 'input' : null
        );
        latest.current.onTextChange(readText(editor.state.doc));
    }, [editor, format, value, control, linkSchemes, edits]);

    // A form reset puts the default back in the text area, and the editor follows after the reset event.
    useEffect(() => {
        const form = control?.form;
        if (!form) return;
        let timer = 0;
        const reset = (event: Event) => {
            clearTimeout(timer);
            timer = window.setTimeout(() => {
                // A form can cancel its reset, and then the text area and the editor keep their edits.
                if (event.defaultPrevented) return;
                // The text area's default is the app's value, or the first value when the app keeps no value.
                const current = latest.current.value;
                const next =
                    current === undefined
                        ? initial
                        : toDoc(current, linkSchemes);
                setAppContent(editor, next);
                content.current = editor.getJSON();
                writeControl(control, serialize(editor, format), null);
                latest.current.onTextChange(readText(editor.state.doc));
            });
        };
        form.addEventListener('reset', reset);
        return () => {
            clearTimeout(timer);
            form.removeEventListener('reset', reset);
        };
    }, [editor, control, format, initial, linkSchemes]);

    // Alt+F10 moves focus to the menu, as in other editors, and Escape there gives it back.
    const focusMenu = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        if (event.defaultPrevented) return;
        if (menu === 'none' || !event.altKey || event.key !== 'F10') return;
        event.preventDefault();
        if (menu === 'floating') {
            editor.view.dispatch(editor.state.tr.setMeta(MENU_KEY, 'show'));
        }
        // The floating menu shows on the next frame, so focus waits for it.
        requestAnimationFrame(() => {
            toolbarRef.current
                ?.querySelector<HTMLElement>(
                    'button:not([aria-disabled="true"]), input'
                )
                ?.focus();
        });
    };

    return (
        <>
            {menu === 'fixed' && (
                <EditorToolbar
                    ref={toolbarRef}
                    editor={editor}
                    items={toolbar ?? FIXED_TOOLBAR}
                    label={menuLabel}
                    aria-controls={attributes['id']}
                    data-part="toolbar"
                />
            )}
            <div
                {...runFirst(handlers)}
                data-part="editor"
                onKeyDown={focusMenu}
            >
                <ScrollArea focusable={false} data-part="scroller">
                    <EditorContent editor={editor} />
                </ScrollArea>
                {children}
            </div>
            {menu === 'floating' && (
                <FloatingMenu
                    toolbarRef={toolbarRef}
                    editor={editor}
                    items={toolbar ?? FLOATING_TOOLBAR}
                    label={menuLabel}
                    controls={attributes['id']}
                />
            )}
            {slash && (
                <SlashMenu
                    state={slash}
                    id={listId}
                    onActiveChange={(active) => setSlash({ ...slash, active })}
                />
            )}
        </>
    );
}

// ProseMirror acts on these events at the text, so the consumer's handlers run first, as the event goes down to it.
function runFirst(handlers: Handlers): Handlers {
    const {
        onKeyDown,
        onKeyDownCapture,
        onPaste,
        onPasteCapture,
        onCut,
        onCutCapture,
        onCopy,
        onCopyCapture,
        onDrop,
        onDropCapture,
        onDragStart,
        onDragStartCapture,
        ...rest
    } = handlers;
    return {
        ...rest,
        onKeyDownCapture: runBoth(onKeyDownCapture, onKeyDown),
        onPasteCapture: runBoth(onPasteCapture, onPaste),
        onCutCapture: runBoth(onCutCapture, onCut),
        onCopyCapture: runBoth(onCopyCapture, onCopy),
        onDropCapture: runBoth(onDropCapture, onDrop),
        onDragStartCapture: runBoth(onDragStartCapture, onDragStart),
    };
}

function runBoth<E>(
    first: ((event: E) => void) | undefined,
    second: ((event: E) => void) | undefined
): (event: E) => void {
    return (event) => {
        first?.(event);
        second?.(event);
    };
}

// The keys move through the list and choose a row, and every other key types into the text.
function chooseWithKeys(
    event: KeyboardEvent,
    view: EditorView,
    open: SlashState | null,
    setSlash: (state: SlashState) => void
): boolean {
    // Enter also confirms a word in an input method, and Safari can report that Enter with keyCode 229 only.
    if (!open || event.isComposing || event.keyCode === 229) return false;
    if (event.key === 'Escape') {
        exitSuggestion(view, SLASH_KEY);
        return true;
    }
    const count = open.props.items.length;
    if (count === 0) return false;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setSlash({ ...open, active: (open.active + step + count) % count });
        return true;
    }
    if (event.key !== 'Enter' && event.key !== 'Tab') return false;
    const command = open.props.items[open.active];
    if (command) open.props.command(command);
    return true;
}

// A value from the app can be past the limit, as a native field's value can, so the limit waits for this change.
// A native field clears undo for a value from the app, so undo never brings back the old text.
function setAppContent(editor: Editor, doc: JSONContent | null) {
    editor
        .chain()
        .setMeta(APP_CONTENT, true)
        .setMeta('addToHistory', false)
        .setContent(doc, { emitUpdate: false })
        .run();
}

function toDoc(
    value: RichValue | undefined,
    linkSchemes: readonly string[]
): JSONContent | null {
    if (value === undefined) return null;
    const doc = typeof value === 'string' ? parseMarkdown(value) : value;
    return removeUnsafeLinks(doc, linkSchemes);
}

function readValue(editor: Editor, format: Format): RichValue {
    const doc = editor.getJSON();
    return format === 'markdown' ? serializeMarkdown(doc) : doc;
}

function serialize(editor: Editor, format: Format): string {
    return toFormText(editor.isEmpty, readValue(editor, format));
}

// The form sends markdown or the document as JSON, and an empty editor sends nothing, so `required` works.
function toFormText(empty: boolean, value: RichValue): string {
    if (empty) return '';
    return typeof value === 'string' ? value : JSON.stringify(value);
}

// The text area is the Field's control, so it gets the events that typing in a native field fires.
function writeControl(
    control: HTMLTextAreaElement | null,
    value: string,
    event: 'input' | 'change' | null
) {
    if (!control) return;
    setNativeValue(control, value);
    if (event) control.dispatchEvent(new Event(event, { bubbles: true }));
}

function isSameValue(current: RichValue, next: RichValue): boolean {
    if (typeof current === 'string' || typeof next === 'string') {
        return current === next;
    }
    return JSON.stringify(current) === JSON.stringify(next);
}
