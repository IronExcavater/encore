import { describe, expect, it } from 'vitest';

import { buildRows } from './layout';
import {
    countPageLines,
    moveInLines,
    moveInMasonry,
    type MasonryBox,
} from './navigation';

// Ten albums in three lanes: lines of 0-2, 3-5, 6-8 and a short last line of 9.
const GRID = { rows: buildRows(10, 3), count: 10, page: 2 };

describe('moveInLines', () => {
    it('goes to the same lane on the next line', () => {
        expect(moveInLines(4, 'forward', GRID)).toBe(7);
    });

    it('goes to the last item when the last line is short', () => {
        expect(moveInLines(8, 'forward', GRID)).toBe(9);
    });

    it('stays on the last line', () => {
        expect(moveInLines(9, 'forward', GRID)).toBe(9);
    });

    it('stays on the first line', () => {
        expect(moveInLines(1, 'back', GRID)).toBe(1);
    });

    it('goes to the same lane on the line before', () => {
        expect(moveInLines(7, 'back', GRID)).toBe(4);
    });

    it('stays in the line at its first lane', () => {
        expect(moveInLines(3, 'out', GRID)).toBe(3);
    });

    it('stays in the line at its last lane', () => {
        expect(moveInLines(5, 'in', GRID)).toBe(5);
    });

    it('stays on the last item of a short line', () => {
        expect(moveInLines(9, 'in', GRID)).toBe(9);
    });

    it('goes to the next lane in the line', () => {
        expect(moveInLines(4, 'in', GRID)).toBe(5);
    });

    it('goes to the ends of the line', () => {
        expect(moveInLines(4, 'lineStart', GRID)).toBe(3);
        expect(moveInLines(4, 'lineEnd', GRID)).toBe(5);
    });

    it('ends a short line at the last item', () => {
        expect(moveInLines(9, 'lineEnd', GRID)).toBe(9);
    });

    it('goes to the first and the last item', () => {
        expect(moveInLines(4, 'first', GRID)).toBe(0);
        expect(moveInLines(4, 'last', GRID)).toBe(9);
    });

    it('goes a page of lines forward in the same lane', () => {
        expect(moveInLines(1, 'pageForward', GRID)).toBe(7);
    });

    it('stops a page forward at the last line', () => {
        expect(moveInLines(5, 'pageForward', GRID)).toBe(9);
    });

    it('stops a page back at the first line', () => {
        expect(moveInLines(5, 'pageBack', GRID)).toBe(2);
    });

    it('moves one item at a time in a list of one lane', () => {
        const list = { rows: buildRows(10000, 1), count: 10000, page: 6 };
        expect(moveInLines(0, 'forward', list)).toBe(1);
        expect(moveInLines(0, 'in', list)).toBe(0);
        expect(moveInLines(9998, 'pageForward', list)).toBe(9999);
    });

    it('stays on the only item', () => {
        const one = { rows: buildRows(1, 3), count: 1, page: 2 };
        expect(moveInLines(0, 'forward', one)).toBe(0);
    });

    // Two years of albums in three lanes: 2024 holds 0-3 and 2023 holds 4-5.
    const YEARS = {
        rows: buildRows(6, 3, [2024, 2024, 2024, 2024, 2023, 2023]),
        count: 6,
        page: 2,
    };

    it('goes past a header to the same lane in the next group', () => {
        expect(moveInLines(1, 'forward', YEARS)).toBe(3);
        expect(moveInLines(3, 'forward', YEARS)).toBe(4);
    });

    it('goes to the last item of a short line in the group before', () => {
        expect(moveInLines(5, 'back', YEARS)).toBe(3);
    });

    it('ends a line at the end of its group', () => {
        expect(moveInLines(4, 'lineEnd', YEARS)).toBe(5);
        expect(moveInLines(3, 'in', YEARS)).toBe(3);
    });

    it('stops at the last loaded item before the placeholders', () => {
        const loading = { rows: buildRows(9, 3), count: 4, page: 2 };
        expect(moveInLines(1, 'forward', loading)).toBe(3);
        expect(moveInLines(3, 'forward', loading)).toBe(3);
        expect(moveInLines(0, 'last', loading)).toBe(3);
    });
});

describe('countPageLines', () => {
    it('moves by the lines in view less one, so a line stays in view', () => {
        expect(countPageLines(buildRows(30, 3), 2, 5)).toBe(3);
    });

    it('leaves the headers in view out of the count', () => {
        const rows = buildRows(4, 1, ['Mon', 'Tue', 'Wed', 'Thu']);
        expect(countPageLines(rows, 0, 7)).toBe(3);
    });

    it('moves at least one line', () => {
        expect(countPageLines(buildRows(3, 3), 0, 0)).toBe(1);
        expect(countPageLines([], 0, 4)).toBe(1);
    });
});

// Three lanes of covers with different heights, in the order the masonry placed them.
const BOXES: MasonryBox[] = [
    { start: 0, end: 100, lane: 0 },
    { start: 0, end: 160, lane: 1 },
    { start: 0, end: 60, lane: 2 },
    { start: 68, end: 128, lane: 2 },
    { start: 108, end: 208, lane: 0 },
    { start: 136, end: 236, lane: 2 },
    { start: 168, end: 268, lane: 1 },
];
const WALL = { boxes: BOXES, lanes: 3, page: 200 };

describe('moveInMasonry', () => {
    it('goes to the next item in the same lane', () => {
        expect(moveInMasonry(2, 'forward', WALL)).toBe(3);
        expect(moveInMasonry(1, 'forward', WALL)).toBe(6);
    });

    it('stays at the end of a lane', () => {
        expect(moveInMasonry(6, 'forward', WALL)).toBe(6);
    });

    it('goes to the item before in the same lane', () => {
        expect(moveInMasonry(5, 'back', WALL)).toBe(3);
    });

    it('goes across to the item beside its middle', () => {
        // The middle of item 4 is at 158, which item 1 spans in the lane to its right.
        expect(moveInMasonry(4, 'in', WALL)).toBe(1);
        // The middle of item 3 is at 98, which item 1 spans in the lane to its left.
        expect(moveInMasonry(3, 'out', WALL)).toBe(1);
    });

    it('goes across to the nearest item when none is beside it', () => {
        const boxes = [
            { start: 0, end: 40, lane: 0 },
            { start: 0, end: 10, lane: 1 },
            { start: 24, end: 40, lane: 1 },
        ];
        expect(moveInMasonry(0, 'in', { boxes, lanes: 2, page: 40 })).toBe(2);
    });

    it('stays at the first and last lane', () => {
        expect(moveInMasonry(0, 'out', WALL)).toBe(0);
        expect(moveInMasonry(5, 'in', WALL)).toBe(5);
    });

    it('goes to the first and last lane beside it', () => {
        expect(moveInMasonry(4, 'lineStart', WALL)).toBe(4);
        expect(moveInMasonry(3, 'lineStart', WALL)).toBe(0);
        expect(moveInMasonry(4, 'lineEnd', WALL)).toBe(5);
    });

    it('goes a page along its lane', () => {
        expect(moveInMasonry(2, 'pageForward', WALL)).toBe(5);
        expect(moveInMasonry(5, 'pageBack', WALL)).toBe(2);
    });

    it('stays when it has no position', () => {
        expect(moveInMasonry(3, 'forward', { ...WALL, boxes: [] })).toBe(3);
    });
});
