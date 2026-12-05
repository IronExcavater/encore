import type { Extensions } from '@tiptap/core';
import { ListKeymap } from '@tiptap/extension-list';
import Typography from '@tiptap/extension-typography';
import {
    CharacterCount,
    Dropcursor,
    Gapcursor,
    Placeholder,
    UndoRedo,
} from '@tiptap/extensions';

import { createSchema } from './schema';
import { SlashCommands, type SlashRender } from './slashCommands';

type EditingOptions = {
    /** The hint in the empty editor. A function, so a new hint needs no new editor. */
    placeholder: () => string;
    /** The most characters, counted as TextField.Count counts them. */
    maxLength: number | undefined;
    /** Draws the slash menu. Without it, a slash is only a slash. */
    renderSlash: SlashRender | undefined;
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
    linkSchemes,
}: EditingOptions): Extensions {
    return [
        ...createSchema(linkSchemes),
        UndoRedo,
        Dropcursor.configure({ color: 'var(--outline-color-focus)', width: 2 }),
        Gapcursor,
        // Backspace and Delete join list items as a person expects at the edge of an item.
        ListKeymap,
        // Two dashes stay two dashes, because three of them at the start of a line make a divider.
        Typography.configure({ emDash: false }),
        Placeholder.configure({
            placeholder: ({ editor }) => {
                if (editor.isEmpty) return placeholder();
                return renderSlash && editor.isFocused ? SLASH_HINT : '';
            },
        }),
        CharacterCount.configure({ limit: maxLength ?? null }),
        ...(renderSlash
            ? [SlashCommands.configure({ render: renderSlash })]
            : []),
    ];
}
