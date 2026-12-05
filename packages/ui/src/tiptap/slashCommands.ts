import { Extension } from '@tiptap/core';
import { PluginKey } from '@tiptap/pm/state';
import Suggestion, { type SuggestionOptions } from '@tiptap/suggestion';

import { filterCommands, SLASH_COMMANDS, type EditorCommand } from './commands';

/** The key of the slash menu's plugin, to close the menu from outside it. */
export const SLASH_KEY = new PluginKey('slashCommands');

/** What the slash menu shows while it is open: React draws it, and the plugin tells it what to show. */
export type SlashRender = NonNullable<
    SuggestionOptions<EditorCommand, EditorCommand>['render']
>;

type SlashOptions = {
    render: SlashRender | null;
};

/** Opens a menu of block commands when a person types `/` at the start of a line or after a space. */
export const SlashCommands = Extension.create<SlashOptions>({
    name: 'slashCommands',

    addOptions() {
        return { render: null };
    },

    addProseMirrorPlugins() {
        const render = this.options.render;
        return [
            Suggestion<EditorCommand, EditorCommand>({
                editor: this.editor,
                pluginKey: SLASH_KEY,
                char: '/',
                // A fixed list escapes a scroll area or a panel that clips, like the small popup.
                floatingUi: { strategy: 'fixed' },
                items: ({ query }) => filterCommands(SLASH_COMMANDS, query),
                // The command replaces the slash and the query, so only the new block stays.
                command: ({ editor, range, props }) => {
                    props.run(editor.chain().focus().deleteRange(range)).run();
                },
                // A slash in code is part of the code, like a path or a comment.
                allow: ({ state, range }) =>
                    !state.doc.resolve(range.from).parent.type.spec.code,
                ...(render && { render }),
            }),
        ];
    },
});
