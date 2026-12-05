import {
    useEffect,
    useRef,
    useState,
    type ComponentProps,
    type KeyboardEvent,
} from 'react';
import { Toolbar } from '@base-ui/react/toolbar';
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import clsx from 'clsx';

import { Check, Link as LinkIcon, Unlink, X } from '@encore/icons';

import Button from '../components/Button/Button';
import { FieldContext, type FieldControl } from '../components/Field/useField';
import Menu from '../components/Menu/Menu';
import MenuGroup from '../components/MenuGroup/MenuGroup';
import MenuRow from '../components/MenuRow/MenuRow';
import TextField from '../components/TextField/TextField';
import Tooltip from '../components/Tooltip/Tooltip';
import {
    BLOCKS,
    canRun,
    HISTORY,
    INSERTS,
    MARKS,
    runCommand,
    STYLES,
    type EditorCommand,
} from './commands';

const ALL_COMMANDS = [...MARKS, ...STYLES, ...BLOCKS, ...INSERTS, ...HISTORY];

type EditorToolbarProps = Omit<ComponentProps<'div'>, 'children'> & {
    editor: Editor;
    /** The commands to show: all of them, the formats of a selection, or the blocks for an empty line. */
    groups: 'all' | 'selection' | 'line';
    /** The name of the toolbar. */
    label: string;
};

type ToolbarState = {
    active: string[];
    enabled: string[];
    /** The address of the link at the caret, or `null` when the caret is not in a link. */
    href: string | null;
    editable: boolean;
};

// The selector runs on each transaction, and the hook renders again only when its result changes.
function readState({ editor }: { editor: Editor }): ToolbarState {
    const href: unknown = editor.getAttributes('link')['href'];
    return {
        active: ALL_COMMANDS.filter((command) =>
            command.isActive?.(editor)
        ).map((command) => command.id),
        enabled: ALL_COMMANDS.filter((command) => canRun(editor, command)).map(
            (command) => command.id
        ),
        href: typeof href === 'string' ? href : null,
        editable: editor.isEditable,
    };
}

/**
 * The formatting controls of TextField's editor, as one ARIA toolbar: Tab reaches it once, and the arrow keys move
 * inside it. Escape gives focus back to the text.
 */
export default function EditorToolbar({
    editor,
    groups,
    label,
    className,
    onKeyDown,
    ...props
}: EditorToolbarProps) {
    const [linking, setLinking] = useState(false);
    const state = useEditorState({ editor, selector: readState });
    // A field that locks closes the link editor, so its address and buttons can't change the text.
    if (linking && !state.editable) setLinking(false);

    // A tooltip stops the Escape on its button, so the toolbar takes it first, as it captures.
    const returnFocus = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Escape') return;
        // A menu of the toolbar sits in a portal, and its Escape closes only the menu.
        const target = event.target;
        if (
            !(target instanceof Node) ||
            !event.currentTarget.contains(target)
        ) {
            return;
        }
        // The Escape belongs to the editor, so a Dialog around the field stays open.
        event.preventDefault();
        event.stopPropagation();
        editor.commands.focus();
    };

    if (linking) {
        return (
            <LinkEditor
                {...props}
                editor={editor}
                href={state.href}
                onDone={() => setLinking(false)}
                className={clsx('editor-toolbar', className)}
                onKeyDown={onKeyDown}
            />
        );
    }

    const button = (command: EditorCommand) => (
        <CommandButton
            key={command.id}
            editor={editor}
            command={command}
            active={state.active.includes(command.id)}
            enabled={state.enabled.includes(command.id)}
        />
    );
    const linkButton = (
        <Tooltip>
            <Toolbar.Button
                aria-label="Link"
                aria-pressed={state.href !== null}
                render={
                    <Button
                        variant="tertiary"
                        size="small"
                        icon={<LinkIcon />}
                        aria-label="Link"
                    />
                }
                onClick={() => setLinking(true)}
            />
        </Tooltip>
    );

    return (
        <Toolbar.Root
            {...props}
            aria-label={label}
            disabled={!state.editable}
            className={clsx('editor-toolbar', className)}
            onKeyDown={onKeyDown}
            onKeyDownCapture={returnFocus}
        >
            {groups === 'all' && (
                <>
                    <StyleMenu editor={editor} active={state.active} />
                    <Toolbar.Separator data-part="separator" />
                </>
            )}
            {groups !== 'line' && (
                <Toolbar.Group aria-label="Format">
                    {MARKS.map(button)}
                    {linkButton}
                </Toolbar.Group>
            )}
            {groups === 'all' && <Toolbar.Separator data-part="separator" />}
            {groups === 'line' && (
                <>
                    <Toolbar.Group aria-label="Style">
                        {STYLES.filter((style) => style.id !== 'paragraph').map(
                            button
                        )}
                    </Toolbar.Group>
                    <Toolbar.Separator data-part="separator" />
                </>
            )}
            {groups !== 'selection' && (
                <Toolbar.Group aria-label="Blocks">
                    {[...BLOCKS, ...INSERTS].map(button)}
                </Toolbar.Group>
            )}
            {groups === 'all' && (
                <>
                    <Toolbar.Separator data-part="separator" />
                    <Toolbar.Group aria-label="History">
                        {HISTORY.map(button)}
                    </Toolbar.Group>
                </>
            )}
        </Toolbar.Root>
    );
}

type CommandButtonProps = {
    editor: Editor;
    command: EditorCommand;
    active: boolean;
    enabled: boolean;
};

function CommandButton({
    editor,
    command,
    active,
    enabled,
}: CommandButtonProps) {
    const Icon = command.icon;
    return (
        <Tooltip>
            <Toolbar.Button
                aria-label={command.label}
                // Only a format that turns on and off has a pressed state, and an action like Undo has none.
                aria-pressed={command.isActive ? active : undefined}
                disabled={!enabled}
                render={
                    <Button
                        variant="tertiary"
                        size="small"
                        icon={<Icon />}
                        aria-label={command.label}
                    />
                }
                onClick={() => runCommand(editor, command)}
            />
        </Tooltip>
    );
}

type StyleMenuProps = {
    editor: Editor;
    active: string[];
};

// The style of a line is one choice of several, so a menu shows them all in little room.
function StyleMenu({ editor, active }: StyleMenuProps) {
    // A choice gives focus to the text, so the menu doesn't take it back to its trigger as it closes.
    const chose = useRef(false);
    const current = STYLES.find((style) => active.includes(style.id));
    const Icon = (current ?? STYLES[0])?.icon ?? Check;

    const choose = (id: string) => {
        const style = STYLES.find((each) => each.id === id);
        if (!style) return;
        chose.current = true;
        runCommand(editor, style);
    };

    return (
        <Menu
            onOpenChange={(open) => {
                if (open) chose.current = false;
            }}
            finalFocus={() => !chose.current}
            trigger={
                <Tooltip>
                    <Toolbar.Button
                        aria-label="Text style"
                        render={
                            <Button
                                variant="tertiary"
                                size="small"
                                icon={<Icon />}
                                aria-label="Text style"
                            />
                        }
                    />
                </Tooltip>
            }
        >
            <MenuGroup
                label="Text style"
                value={current?.id}
                onValueChange={choose}
            >
                {STYLES.map((style) => {
                    const StyleIcon = style.icon;
                    return (
                        <MenuRow
                            key={style.id}
                            value={style.id}
                            icon={<StyleIcon />}
                            closeOnClick
                        >
                            {style.label}
                        </MenuRow>
                    );
                })}
            </MenuGroup>
        </Menu>
    );
}

type LinkEditorProps = Omit<ComponentProps<'div'>, 'children'> & {
    editor: Editor;
    href: string | null;
    onDone: () => void;
};

// The toolbar becomes a field for the address, so the field stays in the same place as the button that opened it.
function LinkEditor({ editor, href, onDone, ...props }: LinkEditorProps) {
    const [address, setAddress] = useState(href ?? '');
    const [invalid, setInvalid] = useState(false);
    const inputRef = useRef<FieldControl | null>(null);

    useEffect(() => {
        inputRef.current?.focus();
    }, []);

    const remove = () => {
        if (!editor.isEditable) return;
        editor.chain().focus().extendMarkRange('link').unsetLink().run();
        onDone();
    };

    const save = () => {
        if (!editor.isEditable) return;
        const next = address.trim();
        if (next === '') {
            remove();
            return;
        }
        // The editor's link rule knows the app's schemes, so it decides which addresses are safe.
        if (!editor.can().setLink({ href: next })) {
            setInvalid(true);
            return;
        }
        const link = { type: 'link', attrs: { href: next } };
        const chain = editor.chain().focus().extendMarkRange('link');
        // With no text chosen, the address becomes the text of the link.
        if (editor.state.selection.empty && href === null) {
            chain
                .insertContent({ type: 'text', text: next, marks: [link] })
                .run();
        } else {
            chain.setLink({ href: next }).run();
        }
        onDone();
    };

    const cancel = () => {
        onDone();
        editor.commands.focus();
    };

    const saveOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
        // Enter also confirms a word in an input method, and Safari can report that Enter with keyCode 229 only.
        const composing =
            event.nativeEvent.isComposing || event.keyCode === 229;
        if (event.key !== 'Enter' || composing) return;
        event.preventDefault();
        save();
    };

    return (
        <div
            {...props}
            role="group"
            aria-label="Link"
            data-linking
            // A tooltip stops the Escape on its button, so the group takes it first, as it captures.
            onKeyDownCapture={(event) => {
                if (event.key !== 'Escape') return;
                event.preventDefault();
                event.stopPropagation();
                cancel();
            }}
        >
            {/* The address belongs to no Field, so the Field of the text around it doesn't check it. */}
            <FieldContext value={null}>
                <TextField
                    ref={inputRef}
                    size="small"
                    aria-label="Link address"
                    placeholder="https://"
                    inputMode="url"
                    autoComplete="url"
                    value={address}
                    aria-invalid={invalid || undefined}
                    onChange={(event) => {
                        setAddress(event.target.value);
                        setInvalid(false);
                    }}
                    onKeyDown={saveOnEnter}
                    className="flex-1"
                />
            </FieldContext>
            <Tooltip>
                <Button
                    variant="tertiary"
                    size="small"
                    icon={<Check />}
                    aria-label="Save link"
                    onClick={save}
                />
            </Tooltip>
            {href !== null && (
                <Tooltip>
                    <Button
                        variant="tertiary"
                        size="small"
                        icon={<Unlink />}
                        aria-label="Remove link"
                        onClick={remove}
                    />
                </Tooltip>
            )}
            <Tooltip>
                <Button
                    variant="tertiary"
                    size="small"
                    icon={<X />}
                    aria-label="Cancel"
                    onClick={cancel}
                />
            </Tooltip>
        </div>
    );
}
