import { describe, expect, it } from 'vitest';

import { varySkeleton } from './variation';

// React's useId gives ids of this shape, and a track list of eight rows gets eight of them.
const ROW_IDS = Array.from({ length: 8 }, (_, index) => `_r_${index + 1}_`);
const MANY_IDS = Array.from({ length: 1000 }, (_, index) => `_r_${index}_`);

describe('varySkeleton', () => {
    it('gives the same width and offset every time for one seed', () => {
        expect(varySkeleton('_r_7_')).toEqual(varySkeleton('_r_7_'));
    });

    it('keeps the width from 40% to 90%', () => {
        const widths = MANY_IDS.map((id) => varySkeleton(id).width);
        expect(Math.min(...widths)).toBeGreaterThanOrEqual(40);
        expect(Math.max(...widths)).toBeLessThanOrEqual(90);
    });

    it('spreads the widths over the whole range', () => {
        const widths = MANY_IDS.map((id) => varySkeleton(id).width);
        expect(Math.min(...widths)).toBeLessThan(43);
        expect(Math.max(...widths)).toBeGreaterThan(87);
    });

    it('keeps the offset within a quarter of a pass', () => {
        const offsets = MANY_IDS.map((id) => varySkeleton(id).offset);
        expect(Math.min(...offsets)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...offsets)).toBeLessThanOrEqual(0.25);
    });

    it('gives the rows of a track list different widths', () => {
        const widths = ROW_IDS.map((id) => varySkeleton(id).width);
        expect(new Set(widths).size).toBeGreaterThanOrEqual(6);
    });

    it('gives the rows of a track list different offsets', () => {
        const offsets = ROW_IDS.map((id) => varySkeleton(id).offset);
        expect(new Set(offsets).size).toBeGreaterThanOrEqual(6);
    });

    it('gives an empty seed a width in the range', () => {
        const { width } = varySkeleton('');
        expect(width).toBeGreaterThanOrEqual(40);
        expect(width).toBeLessThanOrEqual(90);
    });
});
