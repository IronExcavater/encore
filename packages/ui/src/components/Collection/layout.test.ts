import { describe, expect, it } from 'vitest';

import {
    buildRows,
    countPlaceholders,
    findRow,
    keyRow,
    placeMasonry,
    resolveItemSize,
    resolveLanes,
} from './layout';

describe('resolveItemSize', () => {
    it('keeps the item size without an aspect ratio', () => {
        expect(resolveItemSize({ itemSize: 180 }, 320, 2)).toBe(180);
    });

    it('makes a square cover as tall as its lane is wide', () => {
        // Two lanes of 154px in a 320px popup with a 12px gap.
        const layout = { aspectRatio: 1, gap: 12 };
        expect(resolveItemSize(layout, 320, 2)).toBe(154);
    });

    it('makes a wide item shorter than its lane', () => {
        expect(resolveItemSize({ aspectRatio: 2 }, 320, 1)).toBe(160);
    });

    it('makes an item across as wide as its ratio of the row height', () => {
        const layout = { aspectRatio: 1.5, orientation: 'horizontal' as const };
        expect(resolveItemSize(layout, 120, 1)).toBe(180);
    });

    it('rounds to a whole pixel, so the rows stay sharp', () => {
        expect(resolveItemSize({ aspectRatio: 3 }, 320, 1)).toBe(107);
    });

    it('keeps the item size before the lanes have a size', () => {
        expect(resolveItemSize({ aspectRatio: 1, itemSize: 96 }, 0, 2)).toBe(
            96
        );
    });

    it('keeps the item size for an aspect ratio of zero', () => {
        expect(resolveItemSize({ aspectRatio: 0, itemSize: 96 }, 320, 2)).toBe(
            96
        );
    });

    it('keeps the item size for an aspect ratio that is not a number', () => {
        const layout = { aspectRatio: Number.NaN, itemSize: 96 };
        expect(resolveItemSize(layout, 320, 2)).toBe(96);
    });

    it('keeps the item size when the gaps take all the space', () => {
        const layout = { aspectRatio: 1, gap: 200, itemSize: 96 };
        expect(resolveItemSize(layout, 320, 3)).toBe(96);
    });
});

describe('resolveLanes', () => {
    it('uses the lanes that the layout sets', () => {
        expect(resolveLanes({ lanes: 3 }, 320)).toBe(3);
    });

    it('fits as many lanes of the minimum size as the width holds', () => {
        expect(resolveLanes({ minLaneSize: 160, gap: 12 }, 352)).toBe(2);
    });

    it('fits a lane that ends exactly at the edge', () => {
        expect(resolveLanes({ minLaneSize: 160, gap: 12 }, 504)).toBe(3);
    });

    it('keeps one lane when the width is narrower than the minimum', () => {
        expect(resolveLanes({ minLaneSize: 160 }, 120)).toBe(1);
    });

    it('keeps one lane before the width is known', () => {
        expect(resolveLanes({ minLaneSize: 160 }, 0)).toBe(1);
    });

    it('keeps one lane for a width that is not a number', () => {
        expect(resolveLanes({ minLaneSize: 160 }, Number.NaN)).toBe(1);
    });

    it('keeps one lane for a lane count below one', () => {
        expect(resolveLanes({ lanes: 0 }, 320)).toBe(1);
    });

    it('keeps one lane for a lane count that is not a number', () => {
        expect(resolveLanes({ lanes: Number.NaN }, 320)).toBe(1);
    });

    it('keeps one lane for an endless lane count', () => {
        expect(resolveLanes({ lanes: Infinity }, 320)).toBe(1);
    });

    it('keeps one lane for a minimum size of zero', () => {
        expect(resolveLanes({ minLaneSize: 0 }, 320)).toBe(1);
    });

    it('rounds a lane count down to a whole lane', () => {
        expect(resolveLanes({ lanes: 2.7 }, 320)).toBe(2);
    });

    it('lets the lane count win over the minimum size', () => {
        expect(resolveLanes({ lanes: 4, minLaneSize: 160 }, 320)).toBe(4);
    });

    it('uses one lane when the layout sets neither', () => {
        expect(resolveLanes({}, 320)).toBe(1);
    });
});

describe('buildRows', () => {
    it('fills each line with a lane count of items', () => {
        expect(buildRows(7, 3)).toEqual([
            { type: 'line', start: 0, end: 3 },
            { type: 'line', start: 3, end: 6 },
            { type: 'line', start: 6, end: 7 },
        ]);
    });

    it('has no rows for no items', () => {
        expect(buildRows(0, 3)).toEqual([]);
    });

    it('puts a header before each group and starts its items on a new line', () => {
        const years = [2024, 2024, 2024, 2024, 2023, 2023];
        expect(buildRows(6, 3, years)).toEqual([
            { type: 'header', group: 2024, start: 0 },
            { type: 'line', start: 0, end: 3 },
            { type: 'line', start: 3, end: 4 },
            { type: 'header', group: 2023, start: 4 },
            { type: 'line', start: 4, end: 6 },
        ]);
    });

    it('keeps the placeholders after the loaded items in the last group', () => {
        expect(buildRows(4, 2, ['Singles', 'Singles'])).toEqual([
            { type: 'header', group: 'Singles', start: 0 },
            { type: 'line', start: 0, end: 2 },
            { type: 'line', start: 2, end: 4 },
        ]);
    });
});

describe('findRow', () => {
    const rows = buildRows(6, 3, [2024, 2024, 2024, 2024, 2023, 2023]);

    it('finds the line that holds an item', () => {
        expect(findRow(rows, 0)).toBe(1);
        expect(findRow(rows, 3)).toBe(2);
        expect(findRow(rows, 5)).toBe(4);
    });

    it('gives the last row for an item past the end', () => {
        expect(findRow(rows, 9)).toBe(4);
    });

    it('gives the first row when there are no rows', () => {
        expect(findRow([], 3)).toBe(0);
    });
});

describe('keyRow', () => {
    it('gives a header and an item with the same text different keys', () => {
        const header = keyRow({ type: 'header', group: 2026, start: 0 }, 'x');
        const item = keyRow(
            { type: 'line', start: 0, end: 1 },
            keyRow({ type: 'header', group: 2026, start: 0 }, undefined)
        );
        expect(item).not.toBe(header);
    });

    it('gives a placeholder and an item with the same text different keys', () => {
        const line = { type: 'line', start: 4, end: 5 } as const;
        expect(keyRow(line, keyRow(line, undefined))).not.toBe(
            keyRow(line, undefined)
        );
    });

    it('keeps the key of the first item of a line', () => {
        const line = { type: 'line', start: 0, end: 3 } as const;
        expect(keyRow(line, 42)).toBe(keyRow(line, 42));
        expect(keyRow(line, 42)).not.toBe(keyRow(line, 43));
    });
});

describe('countPlaceholders', () => {
    const view = { lanes: 1, viewSize: 320, itemSize: 56, gap: 0 };

    it('fills up to the total when the total is known', () => {
        expect(
            countPlaceholders({
                ...view,
                loaded: 50,
                total: 120,
                hasMore: true,
            })
        ).toBe(70);
    });

    it('shows none when every item of the total has loaded', () => {
        expect(
            countPlaceholders({
                ...view,
                loaded: 120,
                total: 120,
                hasMore: false,
            })
        ).toBe(0);
    });

    it('shows none when more items loaded than the total says', () => {
        expect(
            countPlaceholders({
                ...view,
                loaded: 130,
                total: 120,
                hasMore: false,
            })
        ).toBe(0);
    });

    it('fills one view when more can load and the total is unknown', () => {
        expect(countPlaceholders({ ...view, loaded: 50, hasMore: true })).toBe(
            6
        );
    });

    it('fills each lane of the lines in view', () => {
        expect(
            countPlaceholders({
                loaded: 40,
                hasMore: true,
                lanes: 3,
                viewSize: 360,
                itemSize: 180,
                gap: 12,
            })
        ).toBe(6);
    });

    it('shows one line before the view has a size', () => {
        expect(
            countPlaceholders({
                ...view,
                lanes: 2,
                viewSize: 0,
                loaded: 0,
                hasMore: true,
            })
        ).toBe(2);
    });

    it('shows none when nothing more can load', () => {
        expect(countPlaceholders({ ...view, loaded: 50, hasMore: false })).toBe(
            0
        );
    });

    it('treats a total that is not a number as unknown', () => {
        expect(
            countPlaceholders({
                ...view,
                loaded: 50,
                total: NaN,
                hasMore: false,
            })
        ).toBe(0);
    });
});

describe('placeMasonry', () => {
    it('fills each lane once, then puts each item in the shortest lane', () => {
        expect(placeMasonry([100, 40, 60, 30], 2, 8)).toEqual([
            { lane: 0, start: 0 },
            { lane: 1, start: 0 },
            { lane: 1, start: 48 },
            { lane: 0, start: 108 },
        ]);
    });
    it('takes the lane whose last item came first when two lanes are as short', () => {
        expect(placeMasonry([50, 30, 20, 40], 2, 0)[3]).toEqual({
            lane: 0,
            start: 50,
        });
    });
    it('fills a lane with no item yet before a shorter lane', () => {
        expect(placeMasonry([10, 90, 10], 3, 8)[2]).toEqual({
            lane: 2,
            start: 0,
        });
    });
    it('places nothing for no items', () => {
        expect(placeMasonry([], 3, 8)).toEqual([]);
    });
});
