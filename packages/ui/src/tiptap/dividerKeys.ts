import { Extension, type KeyboardShortcutCommand } from '@tiptap/core';
import { NodeSelection, TextSelection, type Selection } from '@tiptap/pm/state';

/** The position of the divider beside the caret, at the edge of a line with text, or null when there is none. */
export function findDividerBeside(
    selection: Selection,
    side: -1 | 1
): number | null {
    if (!(selection instanceof TextSelection)) return null;
    const { $cursor } = selection;
    // The editor deletes an empty line and then selects the divider, so an empty line needs nothing here.
    if (!$cursor || $cursor.parent.content.size === 0) return null;
    const edge = side < 0 ? 0 : $cursor.parent.content.size;
    if ($cursor.parentOffset !== edge) return null;
    const outside = side < 0 ? $cursor.before() : $cursor.after();
    const $outside = $cursor.doc.resolve(outside);
    const divider = side < 0 ? $outside.nodeBefore : $outside.nodeAfter;
    if (!divider?.isAtom || !NodeSelection.isSelectable(divider)) return null;
    return side < 0 ? outside - divider.nodeSize : outside;
}

// The key selects the divider first, so one key never deletes it with no warning.
function selectDivider(side: -1 | 1): KeyboardShortcutCommand {
    return ({ editor }) => {
        const position = findDividerBeside(editor.state.selection, side);
        if (position === null) return false;
        return editor.commands.setNodeSelection(position);
    };
}

/** Backspace or Delete next to a divider selects it, and a second press removes it. */
export const DividerKeys = Extension.create({
    name: 'dividerKeys',
    // The keys run before the editor's own, which delete the divider at once.
    priority: 1000,

    addKeyboardShortcuts() {
        return { Backspace: selectDivider(-1), Delete: selectDivider(1) };
    },
});
