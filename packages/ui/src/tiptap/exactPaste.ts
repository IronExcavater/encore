import { Extension } from '@tiptap/core';
import type { Slice } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';

// One line of plain text, the slice that a plain text paste into a line gives.
function readPlainLine(slice: Slice): string | null {
    const line = slice.content.firstChild;
    const isLine =
        slice.content.childCount === 1 &&
        slice.openStart === 1 &&
        slice.openEnd === 1 &&
        line?.isTextblock === true;
    if (!line || !isLine) return null;
    let isText = true;
    line.forEach((child) => {
        if (!child.isText) isText = false;
    });
    return isText ? line.textContent : null;
}

/**
 * Gives the paste rules the exact place of a pasted line of plain text. Tiptap finds a paste by a diff of the text, so
 * a pasted address that ends in the letter after it, like `Listen` then `…/session`, lost that letter from its link.
 */
export const ExactPaste = Extension.create({
    name: 'exactPaste',

    addProseMirrorPlugins() {
        return [
            new Plugin({
                key: new PluginKey('exactPaste'),
                props: {
                    handlePaste: (view, event, slice) => {
                        // A copy from an editor brings HTML with its own links, and the paste rules skip it.
                        if (event.clipboardData?.types.includes('text/html'))
                            return false;
                        const text = readPlainLine(slice);
                        if (text === null) return false;
                        // ProseMirror pastes the same way, and the meta names the text and its start for the paste rules.
                        const tr = view.state.tr
                            .replaceSelection(slice)
                            .scrollIntoView();
                        // The caret ends after the pasted line, and a paste over all the text starts inside a new line.
                        tr.setMeta('paste', true).setMeta('applyPasteRules', {
                            from: tr.selection.from - text.length,
                            text,
                        });
                        view.dispatch(tr);
                        return true;
                    },
                },
            }),
        ];
    },
});
