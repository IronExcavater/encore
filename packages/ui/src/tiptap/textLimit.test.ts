import { getSchema } from '@tiptap/core';
import { Node } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';

import { SCHEMA } from './schema';
import { findCut, fitsLimit, readText } from './textLimit';

const schema = getSchema(SCHEMA);

// A document of paragraphs, one for each line.
function docOf(...lines: string[]): Node {
    return Node.fromJSON(schema, {
        type: 'doc',
        content: lines.map((line) => ({
            type: 'paragraph',
            content: [{ type: 'text', text: line }],
        })),
    });
}

describe('fitsLimit', () => {
    it('lets a note grow up to the limit', () => {
        expect(fitsLimit(59, 60, 60)).toBe(true);
    });

    it('stops a note from growing past the limit', () => {
        expect(fitsLimit(60, 61, 60)).toBe(false);
    });

    it('keeps a saved draft that is already past the limit', () => {
        expect(fitsLimit(37, 37, 20)).toBe(true);
    });

    it('lets a person shorten a draft that is past the limit', () => {
        expect(fitsLimit(37, 36, 20)).toBe(true);
    });

    it('stops a draft past the limit from growing', () => {
        expect(fitsLimit(37, 38, 20)).toBe(false);
    });

    it('stops any text when the limit is zero', () => {
        expect(fitsLimit(0, 1, 0)).toBe(false);
    });
});

describe('findCut', () => {
    it('cuts the end of a pasted line', () => {
        const doc = docOf('Two new songs');
        const end = doc.content.size - 1;
        const cut = findCut(doc, end, 6);
        expect(doc.textBetween(cut, end)).toBe(' songs');
    });

    it('counts letters, not the edges between paragraphs', () => {
        const doc = docOf('abcd', 'efgh');
        const end = doc.content.size - 1;
        const cut = findCut(doc, end, 5);
        expect(readText(doc.cut(0, cut))).toBe('abc');
    });

    it('cuts nothing when nothing is past the limit', () => {
        const doc = docOf('Encore');
        const end = doc.content.size - 1;
        expect(findCut(doc, end, 0)).toBe(end);
    });
});
