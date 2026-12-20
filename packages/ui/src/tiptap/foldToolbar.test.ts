import { describe, expect, it } from 'vitest';

import { countFolded, foldOrder, shownParts } from './foldToolbar';

// Text size, List | Bold, Italic, Link | Undo, Redo: Bold, Italic and the text size fold last.
const PARTS = [
    { line: false, last: true },
    { line: false, last: false },
    { line: true, last: false },
    { line: false, last: true },
    { line: false, last: true },
    { line: false, last: false },
    { line: true, last: false },
    { line: false, last: false },
    { line: false, last: false },
];
// Two menus with an arrow, 32px buttons and 9px lines, with a 2px gap: 282px in all.
const WIDTHS = {
    parts: [44, 44, 9, 32, 32, 32, 9, 32, 32],
    more: 32,
    gap: 2,
};

describe('foldOrder', () => {
    it('folds from the end, with Bold, Italic and the text size after the rest', () => {
        expect(foldOrder(PARTS)).toEqual([8, 7, 5, 1, 4, 3, 0]);
    });
});

describe('shownParts', () => {
    it('shows a line only between two shown tools', () => {
        expect(shownParts(PARTS, new Set([7, 8]))).toEqual([0, 1, 2, 3, 4, 5]);
    });

    it('shows one line where the tools between two lines are hidden', () => {
        expect(shownParts(PARTS, new Set([3, 4, 5]))).toEqual([0, 1, 2, 7, 8]);
    });

    it('shows no line before the first shown tool', () => {
        expect(shownParts(PARTS, new Set([0, 1]))).toEqual([3, 4, 5, 6, 7, 8]);
    });
});

describe('countFolded', () => {
    it('folds nothing when every tool fits', () => {
        expect(countFolded(PARTS, { ...WIDTHS, available: 282 })).toBe(0);
    });

    it('folds a second tool when the first leaves no room for More', () => {
        expect(countFolded(PARTS, { ...WIDTHS, available: 281 })).toBe(2);
    });

    it('keeps Bold and the text size while the other tools fold', () => {
        expect(countFolded(PARTS, { ...WIDTHS, available: 150 })).toBe(5);
    });

    it('folds every tool when even the text size and More do not fit', () => {
        expect(countFolded(PARTS, { ...WIDTHS, available: 40 })).toBe(7);
    });

    it('folds nothing on a toolbar with no tools', () => {
        expect(
            countFolded([], { parts: [], more: 32, gap: 2, available: 0 })
        ).toBe(0);
    });
});
