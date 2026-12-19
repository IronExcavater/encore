import {
    Fragment,
    useEffect,
    useRef,
    useState,
    type ComponentProps,
    type KeyboardEvent,
} from 'react';
import { Toolbar } from '@base-ui/react/toolbar';
import { CommandManager, type Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import clsx from 'clsx';

import { Check, ChevronDown, Link as LinkIcon, Unlink, X } from '@encore/icons';

import Button from '../components/Button/Button';
import { FieldContext, type FieldControl } from '../components/Field/useField';
import Menu from '../components/Menu/Menu';
import MenuGroup from '../components/MenuGroup/MenuGroup';
import MenuRow from '../components/MenuRow/MenuRow';
import TextField from '../components/TextField/TextField';
import Tooltip from '../components/Tooltip/Tooltip';
import {
    commandsOf,
    isGroup,
    runCommand,
    type CommandGroup,
    type EditorCommand,
    type ToolbarItem,
} from './commands';

// A host name with a dot and no scheme, like `lrclib.net/docs`.
const BARE_DOMAIN = /^[a-z\d-]+(\.[a-z\d-]+)+(?=$|[/?#:])/i;
// A scheme at the start, like `https:` or an app's `music:`.
const SCHEME = /^[a-z][a-z\d+.-]*:/i;

type EditorToolbarProps = Omit<ComponentProps<'div'>, 'children'> & {
    editor: Editor;
    /** The buttons, menus and lines of the toolbar, in order. */
    items: readonly ToolbarItem[];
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

// Whether the command can run where the caret is, so a button that can't act shows as disabled.
function canRun(editor: Editor, command: EditorCommand): boolean {
    // Without a view, before mount or after destroy, Tiptap's own check answers, as it guards those states.
    if (editor.isDestroyed)
        return command.run(editor.can().chain(), editor).run();
    // Tiptap's can() changes nothing, so a dry run on a spare transaction lets clearNodes act before the next check.
    const dryRun = new CommandManager({ editor }).createChain(editor.state.tr);
    return command.run(dryRun, editor).run();
}

// The selector runs on each transaction, and the hook renders again only when its result changes.
function readState(
    editor: Editor,
    commands: readonly EditorCommand[]
): ToolbarState {
    const href: unknown = editor.getAttributes('link')['href'];
    return {
        active: commands
            .filter((command) => command.isActive?.(editor))
            .map((command) => command.id),
        enabled: commands
            .filter((command) => canRun(editor, command))
            .map((command) => command.id),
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
    items,
    label,
    className,
    onKeyDown,
    ...props
}: EditorToolbarProps) {
    const [linking, setLinking] = useState(false);
    const commands = commandsOf(items);
    const state = useEditorState({
        editor,
        selector: ({ editor: current }) => readState(current, commands),
    });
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
        // Focus can still be on the button of an open menu, and then Escape closes only that menu.
        if (
            target instanceof Element &&
            target.getAttribute('aria-expanded') === 'true'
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
                onClick={() => {
                    if (!linkSelection(editor)) setLinking(true);
                }}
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
            {items.map((item, index) => {
                if (item === 'separator') {
                    return (
                        <Toolbar.Separator
                            // A line has no name, and its place in the list stays the same.
                            key={`separator-${index}`}
                            data-part="separator"
                        />
                    );
                }
                if (item === 'link')
                    return <Fragment key="link">{linkButton}</Fragment>;
                if (isGroup(item)) {
                    return (
                        <GroupMenu
                            key={item.id}
                            editor={editor}
                            group={item}
                            active={state.active}
                            enabled={state.enabled}
                        />
                    );
                }
                return button(item);
            })}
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

type GroupMenuProps = {
    editor: Editor;
    group: CommandGroup;
    active: string[];
    enabled: string[];
};

// A group is one button that opens its commands, so a small toolbar still reaches every format.
function GroupMenu({ editor, group, active, enabled }: GroupMenuProps) {
    // After a choice, the menu gives focus to the text as it closes, so the person types on at once.
    const chose = useRef(false);
    // A list item also holds a paragraph, so the last command that is on, the one around the line, wins.
    const current = group.commands
        .filter((command) => active.includes(command.id))
        .at(-1);
    const Icon = current?.icon ?? group.icon;
    // A paragraph is a line with no choice on, so only another choice makes the button look pressed.
    const isPressed = current !== undefined && current.id !== 'paragraph';

    const choose = (command: EditorCommand) => {
        if (!editor.isEditable) return;
        chose.current = true;
        // The menu gives focus to the text as it closes, so the command doesn't focus it a frame later.
        command.run(editor.chain(), editor).run();
    };

    const rows = group.commands.map((command) => {
        const RowIcon = command.icon;
        const isOn = active.includes(command.id);
        const disabled = !isOn && !enabled.includes(command.id);
        if (group.choice) {
            return (
                <MenuRow
                    key={command.id}
                    value={command.id}
                    // A click on the current choice changes no value, so the click runs the command, which turns it off.
                    onClick={() => choose(command)}
                    icon={<RowIcon />}
                    shortcut={command.shortcut}
                    disabled={disabled}
                    closeOnClick
                >
                    {command.label}
                </MenuRow>
            );
        }
        if (command.isActive) {
            return (
                <MenuRow
                    key={command.id}
                    checked={isOn}
                    onCheckedChange={() => choose(command)}
                    icon={<RowIcon />}
                    shortcut={command.shortcut}
                    disabled={disabled}
                    closeOnClick
                >
                    {command.label}
                </MenuRow>
            );
        }
        return (
            <MenuRow
                key={command.id}
                onClick={() => choose(command)}
                icon={<RowIcon />}
                shortcut={command.shortcut}
                disabled={disabled}
            >
                {command.label}
            </MenuRow>
        );
    });

    return (
        <Menu
            onOpenChange={(open) => {
                if (open) chose.current = false;
            }}
            finalFocus={() => {
                if (!chose.current) return true;
                // The view writes its selection as it takes focus, so the browser's stale caret never paints.
                editor.view.focus();
                return false;
            }}
            trigger={
                <Tooltip>
                    <Toolbar.Button
                        aria-label={group.label}
                        render={
                            <Button
                                variant="tertiary"
                                size="small"
                                icon={<Icon />}
                                aria-label={group.label}
                                data-part="group"
                                // A choice of the group is on, so the button looks pressed, as a format button does.
                                data-active={isPressed ? '' : undefined}
                            >
                                <ChevronDown aria-hidden data-part="chevron" />
                            </Button>
                        }
                    />
                </Tooltip>
            }
        >
            {group.choice ? (
                // With no choice on, the value is null, so the rows stay a set of choices.
                <MenuGroup label={group.label} value={current?.id ?? null}>
                    {rows}
                </MenuGroup>
            ) : (
                rows
            )}
        </Menu>
    );
}

// A typed address like `lrclib.net` means a site, not a route in the app, so it gets the web scheme.
function withWebScheme(address: string): string {
    return BARE_DOMAIN.test(address) ? `https://${address}` : address;
}

// Chosen text that is an address already says where to go, so it becomes a link with no field to fill in.
function linkSelection(editor: Editor): boolean {
    const { from, to, empty } = editor.state.selection;
    if (empty || editor.isActive('link')) return false;
    const text = editor.state.doc.textBetween(from, to, ' ');
    const isAddress =
        !/\s/.test(text) && (SCHEME.test(text) || BARE_DOMAIN.test(text));
    const href = withWebScheme(text);
    // The editor's link rule knows the app's schemes, so it decides which addresses are safe.
    if (!isAddress || !editor.can().setLink({ href })) return false;
    return editor.chain().focus().setLink({ href }).run();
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
        const next = withWebScheme(address.trim());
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
