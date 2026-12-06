import { describe, expect, it } from 'vitest';

import { countLines, resolveLanes } from './layout';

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
