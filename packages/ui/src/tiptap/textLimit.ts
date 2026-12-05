import { Extension } from '@tiptap/core';
import type { Node } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';

/** The meta of a transaction that puts in a value from the app, which the limit lets past, as a native field does. */
export const APP_CONTENT = 'appContent';

type TextLimitOptions = {
    /** The most characters, counted as TextField.Count counts them. */
    limit: number | null;
};

/** The text as TextField.Count counts it: a space for each leaf, like a line break, and no space between blocks. */
export function readText(doc: Node): string {
    return doc.textBetween(0, doc.content.size, undefined, ' ');
}

/** Whether an edit can take the text from one length to another: it stays in the limit, or it adds nothing past it. */
export function fitsLimit(
    before: number,
    after: number,
    limit: number
): boolean {
    return after <= limit || after <= before;
}

/** Stops an edit that adds text past the limit, as a native `maxLength` does. A paste keeps the part that fits. */
export const TextLimit = Extension.create<TextLimitOptions>({
    name: 'textLimit',

    addOptions() {
        return { limit: null };
    },

    addProseMirrorPlugins() {
        const { limit } = this.options;
        if (limit === null) return [];
        return [
            new Plugin({
                key: new PluginKey('textLimit'),
                filterTransaction: (tr, state) => {
                    if (!tr.docChanged || tr.getMeta(APP_CONTENT)) return true;
                    const before = readText(state.doc).length;
                    const after = readText(tr.doc).length;
                    if (fitsLimit(before, after, limit)) return true;
                    if (!tr.getMeta('paste')) return false;
                    // The paste keeps its start, as in a native field, and the part past the limit goes.
                    const end = tr.selection.$head.pos;
                    tr.deleteRange(
                        end - (after - Math.max(before, limit)),
                        end
                    );
                    return fitsLimit(before, readText(tr.doc).length, limit);
                },
            }),
        ];
    },
});
