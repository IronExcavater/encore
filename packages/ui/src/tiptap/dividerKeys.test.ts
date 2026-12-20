import { getSchema } from '@tiptap/core';
import { Node } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';

import { findDividerBeside } from './dividerKeys';
import { SCHEMA } from './schema';

const schema = getSchema(SCHEMA);

// A document of lines, where `---` is a divider and any other string is a paragraph.
function docOf(...lines: string[]): Node {
    return Node.fromJSON(schema, {
        type: 'doc',
        content: lines.map((line) => {
            if (line === '---') return { type: 'horizontalRule' };
            if (line === '') return { type: 'paragraph' };
            return {
                type: 'paragraph',
                content: [{ type: 'text', text: line }],
            };
        }),
    });
}

function caretAt(doc: Node, from: number, to = from): TextSelection {
    return TextSelection.create(doc, from, to);
}

// "Intro" fills 0 to 7, the divider 7 to 8, and "Outro" starts at 8 with its text at 9.
const SET = docOf('Intro', '---', 'Outro');

describe('findDividerBeside', () => {
    it('finds the divider before a line with text, for Backspace at its start', () => {
        expect(findDividerBeside(caretAt(SET, 9), -1)).toBe(7);
    });

    it('finds the divider after a line with text, for Delete at its end', () => {
        expect(findDividerBeside(caretAt(SET, 6), 1)).toBe(7);
    });

    it('finds a divider at the start of the document', () => {
        expect(findDividerBeside(caretAt(docOf('---', 'Outro'), 2), -1)).toBe(
            0
        );
    });

    it('leaves an empty line after a divider to the editor, which deletes the line', () => {
        expect(
            findDividerBeside(caretAt(docOf('Intro', '---', ''), 9), -1)
        ).toBeNull();
    });

    it('finds nothing when the caret is inside the line', () => {
        expect(findDividerBeside(caretAt(SET, 10), -1)).toBeNull();
    });

    it('finds nothing when a line comes before the line', () => {
        expect(
            findDividerBeside(caretAt(docOf('Intro', 'Outro'), 8), -1)
        ).toBeNull();
    });

    it('finds nothing when text is chosen', () => {
        expect(findDividerBeside(caretAt(SET, 9, 11), -1)).toBeNull();
    });
});
