import type { ChainedCommands, Editor } from '@tiptap/core';

import {
    Baseline,
    Bold,
    Code,
    Heading1,
    Heading2,
    Heading3,
    Highlighter,
    Italic,
    List,
    ListOrdered,
    ListTodo,
    Minus,
    Pilcrow,
    Redo2,
    SquareCode,
    Strikethrough,
    TextQuote,
    Underline,
    Undo2,
    type LucideIcon,
} from '@encore/icons';

/** One action of the editor, for its toolbar, its floating menu and its slash menu. An app can add its own. */
export type EditorCommand = {
    id: string;
    label: string;
    icon: LucideIcon;
    /** More words that find the command in the slash menu. */
    aliases?: readonly string[];
    /** The keys that run it, like `mod+b`, which a menu row shows. */
    shortcut?: string;
    /** Whether the format is on where the caret is. A command with it turns on and off, so its button shows as pressed. */
    isActive?: (editor: Editor) => boolean;
    /** Adds the command to a chain, so a caller can focus first or delete the slash text first. The editor is as it was before the chain. */
    run: (chain: ChainedCommands, editor: Editor) => ChainedCommands;
};

/** A button of the toolbar that opens a menu of commands. It shows the icon of the command that is on. */
export type CommandGroup = {
    id: string;
    label: string;
    /** The icon of the button while no command of the group is on. */
    icon: LucideIcon;
    /** Whether the commands are one choice, like the style of a line, so the menu shows them as a set. */
    choice?: boolean;
    commands: readonly EditorCommand[];
};

/** A part of the toolbar: a command as a button, a group as a menu, the link editor, or a line between parts. */
export type ToolbarItem = EditorCommand | CommandGroup | 'link' | 'separator';

export const BOLD: EditorCommand = {
    id: 'bold',
    label: 'Bold',
    icon: Bold,
    shortcut: 'mod+b',
    isActive: (editor) => editor.isActive('bold'),
    run: (chain) => chain.toggleBold(),
};

export const ITALIC: EditorCommand = {
    id: 'italic',
    label: 'Italic',
    icon: Italic,
    shortcut: 'mod+i',
    isActive: (editor) => editor.isActive('italic'),
    run: (chain) => chain.toggleItalic(),
};

export const UNDERLINE: EditorCommand = {
    id: 'underline',
    label: 'Underline',
    icon: Underline,
    shortcut: 'mod+u',
    isActive: (editor) => editor.isActive('underline'),
    run: (chain) => chain.toggleUnderline(),
};

export const STRIKE: EditorCommand = {
    id: 'strike',
    label: 'Strikethrough',
    icon: Strikethrough,
    shortcut: 'mod+shift+s',
    isActive: (editor) => editor.isActive('strike'),
    run: (chain) => chain.toggleStrike(),
};

export const HIGHLIGHT: EditorCommand = {
    id: 'highlight',
    label: 'Highlight',
    icon: Highlighter,
    shortcut: 'mod+shift+h',
    isActive: (editor) => editor.isActive('highlight'),
    run: (chain) => chain.toggleHighlight(),
};

export const INLINE_CODE: EditorCommand = {
    id: 'code',
    label: 'Inline code',
    icon: Code,
    shortcut: 'mod+e',
    isActive: (editor) => editor.isActive('code'),
    run: (chain) => chain.toggleCode(),
};

/** The styles of a line. A line has one of them at a time. */
export const STYLES: readonly EditorCommand[] = [
    {
        id: 'paragraph',
        label: 'Paragraph',
        icon: Pilcrow,
        aliases: ['text', 'plain'],
        shortcut: 'mod+alt+0',
        isActive: (editor) => editor.isActive('paragraph'),
        run: (chain) => chain.setParagraph(),
    },
    {
        id: 'heading-1',
        label: 'Heading 1',
        icon: Heading1,
        aliases: ['title', 'h1'],
        shortcut: 'mod+alt+1',
        isActive: (editor) => editor.isActive('heading', { level: 1 }),
        run: (chain) => chain.setHeading({ level: 1 }),
    },
    {
        id: 'heading-2',
        label: 'Heading 2',
        icon: Heading2,
        aliases: ['subtitle', 'h2'],
        shortcut: 'mod+alt+2',
        isActive: (editor) => editor.isActive('heading', { level: 2 }),
        run: (chain) => chain.setHeading({ level: 2 }),
    },
    {
        id: 'heading-3',
        label: 'Heading 3',
        icon: Heading3,
        aliases: ['h3'],
        shortcut: 'mod+alt+3',
        isActive: (editor) => editor.isActive('heading', { level: 3 }),
        run: (chain) => chain.setHeading({ level: 3 }),
    },
];

export const BULLET_LIST: EditorCommand = {
    id: 'bullet-list',
    label: 'Bulleted list',
    icon: List,
    aliases: ['unordered', 'ul'],
    shortcut: 'mod+shift+8',
    isActive: (editor) => editor.isActive('bulletList'),
    run: (chain) => chain.toggleBulletList(),
};

export const ORDERED_LIST: EditorCommand = {
    id: 'ordered-list',
    label: 'Numbered list',
    icon: ListOrdered,
    aliases: ['ordered', 'ol'],
    shortcut: 'mod+shift+7',
    isActive: (editor) => editor.isActive('orderedList'),
    run: (chain) => chain.toggleOrderedList(),
};

export const TASK_LIST: EditorCommand = {
    id: 'task-list',
    label: 'Task list',
    icon: ListTodo,
    aliases: ['todo', 'checklist', 'checkbox'],
    shortcut: 'mod+shift+9',
    isActive: (editor) => editor.isActive('taskList'),
    run: (chain) => chain.toggleTaskList(),
};

export const QUOTE: EditorCommand = {
    id: 'blockquote',
    label: 'Quote',
    icon: TextQuote,
    aliases: ['blockquote', 'citation'],
    shortcut: 'mod+shift+b',
    isActive: (editor) => editor.isActive('blockquote'),
    run: (chain) => chain.toggleBlockquote(),
};

export const CODE_BLOCK: EditorCommand = {
    id: 'code-block',
    label: 'Code block',
    icon: SquareCode,
    aliases: ['pre', 'snippet'],
    shortcut: 'mod+alt+c',
    isActive: (editor) => editor.isActive('codeBlock'),
    run: (chain) => chain.toggleCodeBlock(),
};

export const DIVIDER: EditorCommand = {
    id: 'divider',
    label: 'Divider',
    icon: Minus,
    aliases: ['rule', 'separator', 'hr', 'line'],
    run: (chain) => chain.setHorizontalRule(),
};

export const UNDO: EditorCommand = {
    id: 'undo',
    label: 'Undo',
    icon: Undo2,
    shortcut: 'mod+z',
    run: (chain) => chain.undo(),
};

export const REDO: EditorCommand = {
    id: 'redo',
    label: 'Redo',
    icon: Redo2,
    shortcut: 'mod+shift+z',
    run: (chain) => chain.redo(),
};

// A line has one type at a time, so a choice first makes the line a paragraph, and the current choice stops there.
function turnInto(command: EditorCommand): EditorCommand {
    return {
        ...command,
        run: (chain, editor) => {
            const paragraph = chain.clearNodes();
            if (command.isActive?.(editor)) return paragraph;
            return command.run(paragraph, editor);
        },
    };
}

/** The size of the line's text: a paragraph or a heading. */
export const TEXT_SIZE: CommandGroup = {
    id: 'text-size',
    label: 'Text size',
    icon: Pilcrow,
    choice: true,
    commands: STYLES.map(turnInto),
};

/** The list that the line is in. */
export const LIST: CommandGroup = {
    id: 'list',
    label: 'List',
    icon: List,
    choice: true,
    commands: [BULLET_LIST, ORDERED_LIST, TASK_LIST].map(turnInto),
};

/** A block around the line: a quote or code. */
export const BLOCK: CommandGroup = {
    id: 'block',
    label: 'Block',
    icon: TextQuote,
    choice: true,
    commands: [QUOTE, CODE_BLOCK].map(turnInto),
};

/** The formats that a toolbar has no room for as buttons. */
export const MORE_FORMATS: CommandGroup = {
    id: 'more-formats',
    label: 'More formats',
    icon: Baseline,
    commands: [UNDERLINE, STRIKE, HIGHLIGHT, INLINE_CODE],
};

/** The floating menu: the type of the line, the main formats and a menu for the rest, so it stays small. */
export const FLOATING_TOOLBAR: readonly ToolbarItem[] = [
    TEXT_SIZE,
    LIST,
    BLOCK,
    BOLD,
    ITALIC,
    'link',
    MORE_FORMATS,
];

/** The toolbar above the text, which also has the divider and the history. */
export const FIXED_TOOLBAR: readonly ToolbarItem[] = [
    TEXT_SIZE,
    LIST,
    BLOCK,
    'separator',
    BOLD,
    ITALIC,
    'link',
    MORE_FORMATS,
    'separator',
    DIVIDER,
    'separator',
    UNDO,
    REDO,
];

/** The commands of the slash menu: everything that makes or changes a block. */
export const SLASH_COMMANDS: readonly EditorCommand[] = [
    ...TEXT_SIZE.commands,
    ...LIST.commands,
    ...BLOCK.commands,
    DIVIDER,
];

/** Whether a part of the toolbar is a group, which opens a menu. */
export function isGroup(item: ToolbarItem): item is CommandGroup {
    return typeof item === 'object' && 'commands' in item;
}

/** Every command of the toolbar, with the commands inside its groups. */
export function commandsOf(items: readonly ToolbarItem[]): EditorCommand[] {
    return items.flatMap((item) => {
        if (typeof item === 'string') return [];
        return isGroup(item) ? [...item.commands] : [item];
    });
}

/** The slash commands whose label or other words start with the query, then those that only contain it. */
export function filterCommands(
    commands: readonly EditorCommand[],
    query: string
): EditorCommand[] {
    const search = query.trim().toLowerCase();
    if (search === '') return [...commands];
    const wordsOf = (command: EditorCommand) =>
        [command.label, ...(command.aliases ?? [])].map((word) =>
            word.toLowerCase()
        );
    const starts = commands.filter((command) =>
        wordsOf(command).some((word) => word.startsWith(search))
    );
    const contains = commands.filter(
        (command) =>
            !starts.includes(command) &&
            wordsOf(command).some((word) => word.includes(search))
    );
    return [...starts, ...contains];
}

/** Runs a command on the editor and gives focus back to the text. */
export function runCommand(editor: Editor, command: EditorCommand): void {
    if (!editor.isEditable) return;
    command.run(editor.chain().focus(), editor).run();
}
