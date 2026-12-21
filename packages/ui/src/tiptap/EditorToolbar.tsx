import {
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type KeyboardEvent,
    type ReactElement,
    type ReactNode,
    type RefObject,
} from 'react';
import { Toolbar } from '@base-ui/react/toolbar';
import {
    CommandManager,
    getMarkRange,
    posToDOMRect,
    type Editor,
} from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import clsx from 'clsx';

import {
    Check,
    ChevronDown,
    Ellipsis,
    Link as LinkIcon,
    Unlink,
} from '@encore/icons';

import Button from '../components/Button/Button';
import { FieldContext } from '../components/Field/useField';
import Menu from '../components/Menu/Menu';
import MenuGroup from '../components/MenuGroup/MenuGroup';
import MenuRow from '../components/MenuRow/MenuRow';
import Popover from '../components/Popover/Popover';
import Separator from '../components/Separator/Separator';
import TextField from '../components/TextField/TextField';
import Tooltip from '../components/Tooltip/Tooltip';
import { composeRefs } from '../helpers/ref';
import useHeldSelection from '../hooks/useHeldSelection';
import {
    commandsOf,
    isGroup,
    runCommand,
    type CommandGroup,
    type EditorCommand,
    type ToolbarItem,
} from './commands';
import {
    countFolded,
    foldOrder,
    shownParts,
    type FoldPart,
    type ToolbarWidths,
} from './foldToolbar';

// A host name with a dot and no scheme, like `lrclib.net/docs`.
const BARE_DOMAIN = /^[a-z\d-]+(\.[a-z\d-]+)+(?=$|[/?#:])/i;
// A scheme at the start, like `https:` or an app's `music:`.
const SCHEME = /^[a-z][a-z\d+.-]*:/i;
// The tools that a person reaches for most, so they fold into More after every other tool.
const FOLD_LAST = new Set(['text-size', 'bold', 'italic']);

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
 * inside it. Escape gives focus back to the text. When the tools don't fit, the last ones fold into a More menu.
 */
export default function EditorToolbar({
    editor,
    items,
    label,
    className,
    onKeyDown,
    ref,
    ...props
}: EditorToolbarProps) {
    // The text that the link popover edits, which stays after it shuts, so it fades out where it was.
    const [linkTarget, setLinkTarget] = useState<LinkTarget | null>(null);
    const [linkOpen, setLinkOpen] = useState(false);
    // WebKit can open the link popover before More shuts, so More must not take focus back from the address.
    const linkFromMore = useRef(false);
    const [folded, setFolded] = useState(0);
    const [moreOpen, setMoreOpen] = useState(false);
    // A wider toolbar can show every tool while More is open, and then More has no rows, so it closes.
    if (moreOpen && folded === 0) setMoreOpen(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const commands = commandsOf(items);
    const state = useEditorState({
        editor,
        selector: ({ editor: current }) => readState(current, commands),
    });
    // A field that locks closes the link popover, so its address and button can't change the text.
    if (linkOpen && !state.editable) setLinkOpen(false);

    const parts = items.map(toFoldPart);
    const foldedTools = new Set(foldOrder(parts).slice(0, folded));
    const shown = new Set(shownParts(parts, foldedTools));
    // The menu shows the folded tools in their order, with the lines between their groups.
    const shownTools = new Set(
        parts.flatMap((_, index) => (foldedTools.has(index) ? [] : [index]))
    );
    const moreItems = shownParts(parts, shownTools).flatMap(
        (index) => items[index] ?? []
    );

    // The toolbar measures again when its tools change.
    useLayoutEffect(() => {
        const root = rootRef.current;
        if (!root) return;
        const fit = () =>
            setFolded(countFolded(items.map(toFoldPart), readWidths(root)));
        // The first fit is before the first paint, so the toolbar never shows its tools cut off.
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(root);
        return () => observer.disconnect();
    }, [items]);

    // A folded tool can't keep focus, so focus goes to More, which now holds it.
    useLayoutEffect(() => {
        const root = rootRef.current;
        if (!root?.querySelector(':scope > [data-folded] :focus')) return;
        lastShownButton(root)?.focus();
    }, [folded]);

    // A More button that folded away can't take focus back, so the last tool that shows takes it.
    const moreFocus = () => {
        if (linkFromMore.current) {
            linkFromMore.current = false;
            return false;
        }
        const root = rootRef.current;
        if (!root?.querySelector(':scope > [data-part="more"][data-folded]')) {
            return true;
        }
        return lastShownButton(root) ?? true;
    };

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

    const openLink = () => {
        if (linkSelection(editor)) return;
        setLinkTarget(findLinkTarget(editor));
        setLinkOpen(true);
    };

    const tool = (item: ToolbarItem) => {
        if (item === 'separator')
            return <Toolbar.Separator data-part="separator" />;
        if (item === 'link') {
            return (
                <LinkPopover
                    editor={editor}
                    href={state.href}
                    target={linkTarget}
                    open={linkOpen}
                    onOpenChange={(open) => {
                        if (open) openLink();
                        else setLinkOpen(false);
                    }}
                    trigger={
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
                            />
                        </Tooltip>
                    }
                />
            );
        }
        if (isGroup(item)) {
            return <GroupMenu editor={editor} group={item} state={state} />;
        }
        return (
            <CommandButton
                editor={editor}
                command={item}
                active={state.active.includes(item.id)}
                enabled={state.enabled.includes(item.id)}
            />
        );
    };

    const moreRows: RowsOf = (choose) =>
        moreItems.map((item, index) => {
            if (item === 'separator') {
                // A line has no name, and its place in the menu stays the same while the fold holds.
                return <Separator key={`separator-${index}`} />;
            }
            if (item === 'link') {
                return (
                    <MenuRow
                        key="link"
                        icon={<LinkIcon />}
                        onClick={() =>
                            choose(() => {
                                if (linkSelection(editor)) return true;
                                linkFromMore.current = true;
                                setLinkTarget(findLinkTarget(editor));
                                setLinkOpen(true);
                                return false;
                            })
                        }
                    >
                        Link
                    </MenuRow>
                );
            }
            if (isGroup(item)) {
                const Icon = currentOf(item, state.active)?.icon ?? item.icon;
                return (
                    <MenuRow
                        key={item.id}
                        icon={<Icon />}
                        content={groupRows(editor, item, state, choose)}
                    >
                        {item.label}
                    </MenuRow>
                );
            }
            return commandRow(editor, item, state, choose, false);
        });

    return (
        <Toolbar.Root
            {...props}
            ref={composeRefs(rootRef, ref)}
            aria-label={label}
            disabled={!state.editable}
            className={clsx('editor-toolbar', className)}
            onKeyDown={onKeyDown}
            onKeyDownCapture={returnFocus}
        >
            {items.map((item, index) => (
                <div
                    // A line has no name, and its place in the list stays the same.
                    key={
                        typeof item === 'string' ? `${item}-${index}` : item.id
                    }
                    data-part="item"
                    data-folded={!shown.has(index) || undefined}
                >
                    {tool(item)}
                </div>
            ))}
            <div data-part="more" data-folded={folded === 0 || undefined}>
                <ToolMenu
                    editor={editor}
                    trigger={
                        <Tooltip>
                            <Toolbar.Button
                                aria-label="More"
                                render={
                                    <Button
                                        variant="tertiary"
                                        size="small"
                                        icon={<Ellipsis />}
                                        aria-label="More"
                                    />
                                }
                            />
                        </Tooltip>
                    }
                    rows={moreRows}
                    open={moreOpen}
                    onOpenChange={setMoreOpen}
                    returnFocus={moreFocus}
                />
            </div>
        </Toolbar.Root>
    );
}

// The last button that shows, which is More while any tool is folded.
function lastShownButton(root: HTMLElement): HTMLElement | undefined {
    const buttons = root.querySelectorAll<HTMLElement>(
        ':scope > :not([data-folded]) button'
    );
    return [...buttons].at(-1);
}

function toFoldPart(item: ToolbarItem): FoldPart {
    return {
        line: item === 'separator',
        last: typeof item === 'object' && FOLD_LAST.has(item.id),
    };
}

// Folded parts come back while the toolbar measures, so a toolbar that fits its content grows to hold them.
function readWidths(root: HTMLElement): ToolbarWidths {
    const widthOf = (element: Element) => element.getBoundingClientRect().width;
    root.toggleAttribute('data-measuring', true);
    const style = getComputedStyle(root);
    const padding =
        (Number.parseFloat(style.paddingInlineStart) || 0) +
        (Number.parseFloat(style.paddingInlineEnd) || 0);
    const more = root.querySelector(':scope > [data-part="more"]');
    const widths = {
        parts: [...root.querySelectorAll(':scope > [data-part="item"]')].map(
            widthOf
        ),
        more: more ? widthOf(more) : 0,
        gap: Number.parseFloat(style.columnGap) || 0,
        available: root.clientWidth - padding,
    };
    root.removeAttribute('data-measuring');
    return widths;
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

/** Runs a choice from a menu. It returns whether the text takes focus as the menu closes. */
type Choose = (act: () => boolean) => void;
type RowsOf = (choose: Choose) => ReactNode;

type ToolMenuProps = {
    editor: Editor;
    trigger: ReactElement;
    rows: RowsOf;
    open?: boolean | undefined;
    onOpenChange?: ((open: boolean) => void) | undefined;
    /** Where focus goes when the menu closes with no choice: an element, `true` for the trigger, or `false` to stay. */
    returnFocus?: (() => HTMLElement | boolean) | undefined;
};

// After a choice, the menu gives focus to the text as it closes, so the person types on at once.
function ToolMenu({
    editor,
    trigger,
    rows,
    open,
    onOpenChange,
    returnFocus,
}: ToolMenuProps) {
    const chose = useRef(false);
    const choose: Choose = (act) => {
        if (!editor.isEditable) return;
        chose.current = act();
        // Focus goes back to the text before the menu closes, so the field stays in use and keeps its hint.
        if (chose.current) editor.view.focus();
    };
    return (
        <Menu
            open={open}
            onOpenChange={(next) => {
                onOpenChange?.(next);
                if (next) chose.current = false;
            }}
            finalFocus={() => {
                if (!chose.current) return returnFocus?.() ?? true;
                // The view writes its selection as it takes focus, so the browser's stale caret never paints.
                editor.view.focus();
                return false;
            }}
            trigger={trigger}
        >
            {rows(choose)}
        </Menu>
    );
}

// A list item also holds a paragraph, so the last command that is on, the one around the line, wins.
function currentOf(
    group: CommandGroup,
    active: readonly string[]
): EditorCommand | undefined {
    return group.commands
        .filter((command) => active.includes(command.id))
        .at(-1);
}

function commandRow(
    editor: Editor,
    command: EditorCommand,
    state: ToolbarState,
    choose: Choose,
    isChoice: boolean
) {
    const RowIcon = command.icon;
    const isOn = state.active.includes(command.id);
    const disabled = !isOn && !state.enabled.includes(command.id);
    const run = () => choose(() => command.run(editor.chain(), editor).run());
    if (isChoice) {
        return (
            <MenuRow
                key={command.id}
                value={command.id}
                // A click on the current choice changes no value, so the click runs the command, which turns it off.
                onClick={run}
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
                onCheckedChange={run}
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
            onClick={run}
            icon={<RowIcon />}
            shortcut={command.shortcut}
            disabled={disabled}
        >
            {command.label}
        </MenuRow>
    );
}

function groupRows(
    editor: Editor,
    group: CommandGroup,
    state: ToolbarState,
    choose: Choose
) {
    const rows = group.commands.map((command) =>
        commandRow(editor, command, state, choose, group.choice ?? false)
    );
    if (!group.choice) return rows;
    return (
        // With no choice on, the value is null, so the rows stay a set of choices.
        // The rows explain themselves, so the group has a name for a screen reader and no heading.
        <MenuGroup
            aria-label={group.label}
            value={currentOf(group, state.active)?.id ?? null}
        >
            {rows}
        </MenuGroup>
    );
}

type GroupMenuProps = {
    editor: Editor;
    group: CommandGroup;
    state: ToolbarState;
};

// A group is one button that opens its commands, so a small toolbar still reaches every format.
function GroupMenu({ editor, group, state }: GroupMenuProps) {
    const current = currentOf(group, state.active);
    const Icon = current?.icon ?? group.icon;
    // A paragraph is a line with no choice on, so only another choice makes the button look pressed.
    const isPressed = current !== undefined && current.id !== 'paragraph';

    return (
        <ToolMenu
            editor={editor}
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
            rows={(choose) => groupRows(editor, group, state, choose)}
        />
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

type LinkTarget = {
    /** The text that stays marked while the popover is open. */
    range: Range;
    /** Where the popover sits, which the editor measures, so a caret on an empty line has a place too. */
    anchor: { getBoundingClientRect: () => DOMRect };
};

// The popover sits at the chosen text, or at the whole link around the caret, and that text stays marked.
function findLinkTarget(editor: Editor): LinkTarget {
    const { state, view } = editor;
    const { $from, from, to, empty } = state.selection;
    const linkType = state.schema.marks['link'];
    const link = empty && linkType ? getMarkRange($from, linkType) : undefined;
    const start = link?.from ?? from;
    const end = link?.to ?? to;
    const startPoint = view.domAtPos(start);
    const endPoint = view.domAtPos(end);
    const range = document.createRange();
    range.setStart(startPoint.node, startPoint.offset);
    range.setEnd(endPoint.node, endPoint.offset);
    return {
        range,
        anchor: { getBoundingClientRect: () => posToDOMRect(view, start, end) },
    };
}

type LinkPopoverProps = {
    editor: Editor;
    href: string | null;
    /** The text that the popover edits and sits at. */
    target: LinkTarget | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    trigger: ReactElement;
};

// The address opens in a popover at the text, so the toolbar keeps its place and the text stays in view.
function LinkPopover({
    editor,
    href,
    target,
    open,
    onOpenChange,
    trigger,
}: LinkPopoverProps) {
    useHeldSelection(open ? (target?.range ?? null) : null);
    const formRef = useRef<HTMLDivElement>(null);

    // Focus goes back to the text, unless a press outside put it on another control.
    const focusText = () => {
        const active = document.activeElement;
        const movedAway =
            active !== null &&
            active !== document.body &&
            !formRef.current?.contains(active);
        if (!movedAway) editor.view.focus();
        return false;
    };

    return (
        <Popover
            trigger={trigger}
            open={open}
            onOpenChange={onOpenChange}
            anchor={target?.anchor}
            align="start"
            aria-label="Link"
            className="editor-link"
            finalFocus={focusText}
        >
            <LinkForm
                ref={formRef}
                editor={editor}
                href={href}
                onDone={() => onOpenChange(false)}
            />
        </Popover>
    );
}

type LinkFormProps = {
    editor: Editor;
    href: string | null;
    onDone: () => void;
    ref: RefObject<HTMLDivElement | null>;
};

// Enter or the save button keeps the address, and a press outside the popover cancels it.
function LinkForm({ editor, href, onDone, ref }: LinkFormProps) {
    const [address, setAddress] = useState(href ?? '');
    const [invalid, setInvalid] = useState(false);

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

    const saveOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
        // Enter also confirms a word in an input method, and Safari can report that Enter with keyCode 229 only.
        const composing =
            event.nativeEvent.isComposing || event.keyCode === 229;
        if (event.key !== 'Enter' || composing) return;
        event.preventDefault();
        save();
    };

    return (
        <div ref={ref}>
            {/* The address belongs to no Field, so the Field of the text around it doesn't check it. */}
            <FieldContext value={null}>
                <TextField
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
                    end={
                        <>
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
                        </>
                    }
                />
            </FieldContext>
        </div>
    );
}
