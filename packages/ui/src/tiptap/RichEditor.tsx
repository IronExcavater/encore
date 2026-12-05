import {
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type KeyboardEvent as ReactKeyboardEvent,
    type ReactNode,
} from 'react';
import type { Editor, JSONContent } from '@tiptap/core';
import type { EditorView } from '@tiptap/pm/view';
import { EditorContent, useEditor } from '@tiptap/react';
import { exitSuggestion } from '@tiptap/suggestion';

import { setNativeValue } from '../helpers/nativeValue';
import { createEditing } from './editing';
import EditorToolbar from './EditorToolbar';
import FloatingMenu, { MENU_KEY } from './FloatingMenu';
import { parseMarkdown, removeUnsafeLinks, serializeMarkdown } from './markup';
import { SLASH_KEY, type SlashRender } from './slashCommands';
import SlashMenu, { rowId, type SlashState } from './SlashMenu';

// Everything that needs the Tiptap editor lives in this module and its imports, so TextField loads them as one chunk.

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
    slashCommands: boolean;
    /** The name of the formatting toolbar. */
    menuLabel: string;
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
    slashCommands,
    menuLabel,
    children,
}: RichEditorProps) {
    const listId = useId();
    const toolbarRef = useRef<HTMLDivElement | null>(null);
    const [slash, setSlash] = useState<SlashState | null>(null);
    // The first value comes back when the form resets.
    const [initial] = useState(() => toDoc(value ?? defaultValue));
    // A blur after an edit fires a change event, as a native field does, so a Field shows its errors then.
    const valueAtFocus = useRef('');
    // The editor keeps the callbacks of its first render, so they read the latest props and state from here.
    const latest = useRef({
        format,
        onValueChange,
        onTextChange,
        control,
        placeholder,
        slash,
    });
    useLayoutEffect(() => {
        latest.current = {
            format,
            onValueChange,
            onTextChange,
            control,
            placeholder,
            slash,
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
                renderSlash: slashCommands ? renderSlash : undefined,
            }),
            content: initial,
            editable,
            editorProps: { attributes },
            shouldRerenderOnTransaction: false,
            onCreate: ({ editor: created }) =>
                latest.current.onTextChange(readText(created)),
            onUpdate: ({ editor: changed }) => {
                const { format: now, control: area } = latest.current;
                writeControl(area, serialize(changed, now), 'input');
                latest.current.onTextChange(readText(changed));
                latest.current.onValueChange(readValue(changed, now));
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
        // The limit and the slash plugin are part of the editor's plugins, so a new one needs a new editor.
        [maxLength, slashCommands]
    );

    useEffect(() => {
        onEditorChange(editor);
        return () => onEditorChange(null);
    }, [editor, onEditorChange]);

    useEffect(() => {
        editor.setEditable(editable, false);
    }, [editor, editable]);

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
        editor.setOptions({ editorProps: { attributes: next } });
    }, [editor, attributesKey]);

    // A value from the app replaces the content, unless it is the value that the editor just sent.
    useEffect(() => {
        if (value === undefined) return;
        if (isSameValue(readValue(editor, format), value)) return;
        editor.commands.setContent(toDoc(value), { emitUpdate: false });
        writeControl(control, serialize(editor, format), null);
        latest.current.onTextChange(readText(editor));
    }, [editor, format, value, control]);

    // A form reset puts the first value back in the text area, and the editor follows after the reset event.
    useEffect(() => {
        const form = control?.form;
        if (!form) return;
        let timer = 0;
        const reset = () => {
            clearTimeout(timer);
            timer = window.setTimeout(() => {
                editor.commands.setContent(initial, { emitUpdate: false });
                latest.current.onTextChange(readText(editor));
            });
        };
        form.addEventListener('reset', reset);
        return () => {
            clearTimeout(timer);
            form.removeEventListener('reset', reset);
        };
    }, [editor, control, initial]);

    // Alt+F10 moves focus to the menu, as in other editors, and Escape there gives it back.
    const focusMenu = (event: ReactKeyboardEvent<HTMLDivElement>) => {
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
                    groups="all"
                    label={menuLabel}
                    aria-controls={attributes['id']}
                    data-part="toolbar"
                />
            )}
            <div data-part="editor" onKeyDown={focusMenu}>
                <EditorContent editor={editor} />
                {children}
            </div>
            {menu === 'floating' && (
                <FloatingMenu
                    toolbarRef={toolbarRef}
                    editor={editor}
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

// The keys move through the list and choose a row, and every other key types into the text.
function chooseWithKeys(
    event: KeyboardEvent,
    view: EditorView,
    open: SlashState | null,
    setSlash: (state: SlashState) => void
): boolean {
    // Enter also confirms a word in an input method, and that Enter belongs to the input method.
    if (!open || event.isComposing) return false;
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

function toDoc(value: RichValue | undefined): JSONContent | null {
    if (value === undefined) return null;
    const doc = typeof value === 'string' ? parseMarkdown(value) : value;
    return removeUnsafeLinks(doc);
}

function readValue(editor: Editor, format: Format): RichValue {
    const doc = editor.getJSON();
    return format === 'markdown' ? serializeMarkdown(doc) : doc;
}

/** The text as CharacterCount counts it: a space for each leaf, like a line break, and no space between blocks. */
function readText(editor: Editor): string {
    const doc = editor.state.doc;
    return doc.textBetween(0, doc.content.size, undefined, ' ');
}

// The form sends markdown or the document as JSON, and an empty editor sends nothing, so `required` works.
function serialize(editor: Editor, format: Format): string {
    if (editor.isEmpty) return '';
    const doc = editor.getJSON();
    return format === 'markdown' ? serializeMarkdown(doc) : JSON.stringify(doc);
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
