import type { ChainedCommands, Editor } from '@tiptap/core';

import {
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

/** One action of the editor, for its toolbar, its floating menu and its slash menu. */
export type EditorCommand = {
    id: string;
    label: string;
    icon: LucideIcon;
    /** More words that find the command in the slash menu. */
    aliases?: readonly string[];
    /** Whether the format is on where the caret is. A command with it turns on and off, so its button shows as pressed. */
    isActive?: (editor: Editor) => boolean;
    /** Adds the command to a chain, so a caller can focus first or delete the slash text first. */
    run: (chain: ChainedCommands) => ChainedCommands;
};

/** The formats of a run of text. Each one turns on and off. */
export const MARKS: readonly EditorCommand[] = [
    {
        id: 'bold',
        label: 'Bold',
        icon: Bold,
        isActive: (editor) => editor.isActive('bold'),
        run: (chain) => chain.toggleBold(),
    },
    {
        id: 'italic',
        label: 'Italic',
        icon: Italic,
        isActive: (editor) => editor.isActive('italic'),
        run: (chain) => chain.toggleItalic(),
    },
    {
        id: 'underline',
        label: 'Underline',
        icon: Underline,
        isActive: (editor) => editor.isActive('underline'),
        run: (chain) => chain.toggleUnderline(),
    },
    {
        id: 'strike',
        label: 'Strikethrough',
        icon: Strikethrough,
        isActive: (editor) => editor.isActive('strike'),
        run: (chain) => chain.toggleStrike(),
    },
    {
        id: 'highlight',
        label: 'Highlight',
        icon: Highlighter,
        isActive: (editor) => editor.isActive('highlight'),
        run: (chain) => chain.toggleHighlight(),
    },
    {
        id: 'code',
        label: 'Code',
        icon: Code,
        isActive: (editor) => editor.isActive('code'),
        run: (chain) => chain.toggleCode(),
    },
];

/** The styles of a line. A line has one of them at a time. */
export const STYLES: readonly EditorCommand[] = [
    {
        id: 'paragraph',
        label: 'Text',
        icon: Pilcrow,
        aliases: ['paragraph', 'plain'],
        isActive: (editor) => editor.isActive('paragraph'),
        run: (chain) => chain.setParagraph(),
    },
    {
        id: 'heading-1',
        label: 'Heading 1',
        icon: Heading1,
        aliases: ['title', 'h1'],
        isActive: (editor) => editor.isActive('heading', { level: 1 }),
        run: (chain) => chain.setHeading({ level: 1 }),
    },
    {
        id: 'heading-2',
        label: 'Heading 2',
        icon: Heading2,
        aliases: ['subtitle', 'h2'],
        isActive: (editor) => editor.isActive('heading', { level: 2 }),
        run: (chain) => chain.setHeading({ level: 2 }),
    },
    {
        id: 'heading-3',
        label: 'Heading 3',
        icon: Heading3,
        aliases: ['h3'],
        isActive: (editor) => editor.isActive('heading', { level: 3 }),
        run: (chain) => chain.setHeading({ level: 3 }),
    },
];

/** The blocks that hold lines, like a list or a quote. Each one turns on and off. */
export const BLOCKS: readonly EditorCommand[] = [
    {
        id: 'bullet-list',
        label: 'Bulleted list',
        icon: List,
        aliases: ['unordered', 'ul'],
        isActive: (editor) => editor.isActive('bulletList'),
        run: (chain) => chain.toggleBulletList(),
    },
    {
        id: 'ordered-list',
        label: 'Numbered list',
        icon: ListOrdered,
        aliases: ['ordered', 'ol'],
        isActive: (editor) => editor.isActive('orderedList'),
        run: (chain) => chain.toggleOrderedList(),
    },
    {
        id: 'task-list',
        label: 'Task list',
        icon: ListTodo,
        aliases: ['todo', 'checklist', 'checkbox'],
        isActive: (editor) => editor.isActive('taskList'),
        run: (chain) => chain.toggleTaskList(),
    },
    {
        id: 'blockquote',
        label: 'Quote',
        icon: TextQuote,
        aliases: ['blockquote', 'citation'],
        isActive: (editor) => editor.isActive('blockquote'),
        run: (chain) => chain.toggleBlockquote(),
    },
    {
        id: 'code-block',
        label: 'Code block',
        icon: SquareCode,
        aliases: ['pre', 'snippet'],
        isActive: (editor) => editor.isActive('codeBlock'),
        run: (chain) => chain.toggleCodeBlock(),
    },
];

/** The blocks that a person adds, not turns on. */
export const INSERTS: readonly EditorCommand[] = [
    {
        id: 'divider',
        label: 'Divider',
        icon: Minus,
        aliases: ['rule', 'separator', 'hr', 'line'],
        run: (chain) => chain.setHorizontalRule(),
    },
];

export const HISTORY: readonly EditorCommand[] = [
    {
        id: 'undo',
        label: 'Undo',
        icon: Undo2,
        run: (chain) => chain.undo(),
    },
    {
        id: 'redo',
        label: 'Redo',
        icon: Redo2,
        run: (chain) => chain.redo(),
    },
];

/** The commands of the slash menu: everything that makes or changes a block. */
export const SLASH_COMMANDS: readonly EditorCommand[] = [
    ...STYLES,
    ...BLOCKS,
    ...INSERTS,
];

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
    command.run(editor.chain().focus()).run();
}

/** Whether the command can run where the caret is, so a button that can't act shows as disabled. */
export function canRun(editor: Editor, command: EditorCommand): boolean {
    return command.run(editor.can().chain()).run();
}
