import type { Extensions } from '@tiptap/core';
import { ListKeymap } from '@tiptap/extension-list';
import Typography from '@tiptap/extension-typography';
import {
    Dropcursor,
    Gapcursor,
    Placeholder,
    UndoRedo,
} from '@tiptap/extensions';

import { createSchema } from './schema';
import type { EditorCommand } from './commands';
import { DividerKeys } from './dividerKeys';
import { ExactPaste } from './exactPaste';
import { SlashCommands, type SlashRender } from './slashCommands';
import { TextLimit } from './textLimit';

type EditingOptions = {
    /** The hint in the empty editor. A function, so a new hint needs no new editor. */
    placeholder: () => string;
    /** The most characters, counted as TextField.Count counts them. */
    maxLength: number | undefined;
    /** Draws the slash menu. Without it, a slash is only a slash. */
    renderSlash: SlashRender | undefined;
    /** The commands of the slash menu. A function, so a new list needs no new editor. */
    slashCommands: () => readonly EditorCommand[];
    /** The schemes of app links that a link can use, like `music:`. */
    linkSchemes: readonly string[];
};

/** The hint on an empty line while the slash menu is on, so a person finds the commands. */
const SLASH_HINT = 'Type / for commands';

/** The extensions of the editor: the schema that Text reads, and the behaviour that only editing needs. */
export function createEditing({
    placeholder,
    maxLength,
    renderSlash,
    slashCommands,
    linkSchemes,
}: EditingOptions): Extensions {
    return [
        ...createSchema(linkSchemes),
        UndoRedo,
        Dropcursor.configure({ color: 'var(--outline-color-focus)', width: 2 }),
        Gapcursor,
        // Backspace and Delete join list items as a person expects at the edge of an item.
        ListKeymap,
        DividerKeys,
        // Two dashes stay two dashes, because three of them at the start of a line make a divider.
        Typography.configure({ emDash: false }),
        // The hint ignores focus, so a toolbar menu that takes focus keeps it, and the field's CSS hides it.
        Placeholder.configure({
            placeholder: ({ editor }) => {
                if (editor.isEmpty) return placeholder();
                return renderSlash ? SLASH_HINT : '';
            },
        }),
        TextLimit.configure({ limit: maxLength ?? null }),
        ExactPaste,
        ...(renderSlash
            ? [
                  SlashCommands.configure({
                      render: renderSlash,
                      commands: slashCommands,
                  }),
              ]
            : []),
    ];
}
