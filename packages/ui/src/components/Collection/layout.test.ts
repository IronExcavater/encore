import { describe, expect, it } from 'vitest';

import { countLines, countPlaceholders, resolveLanes } from './layout';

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

describe('countLines', () => {
    it('puts a lane count of items on each line of a grid', () => {
        expect(countLines(10, 3, 'grid')).toBe(4);
    });

    it('gives each item a line of its own in masonry', () => {
        expect(countLines(10, 3, 'masonry')).toBe(10);
    });

    it('has no lines for no items', () => {
        expect(countLines(0, 3, 'list')).toBe(0);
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
