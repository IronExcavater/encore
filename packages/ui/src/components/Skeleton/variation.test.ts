import { describe, expect, it } from 'vitest';

import { varySkeleton } from './variation';

// React's useId gives ids of this shape, and a track list of eight rows gets eight of them.
const ROW_IDS = Array.from({ length: 8 }, (_, index) => `_r_${index + 1}_`);
const MANY_IDS = Array.from({ length: 1000 }, (_, index) => `_r_${index}_`);

describe('varySkeleton', () => {
    it('gives the same length and offset every time for one seed', () => {
        expect(varySkeleton('_r_7_')).toEqual(varySkeleton('_r_7_'));
    });

    it('keeps the length from 8 to 22 characters', () => {
        const lengths = MANY_IDS.map((id) => varySkeleton(id).chars);
        expect(Math.min(...lengths)).toBeGreaterThanOrEqual(8);
        expect(Math.max(...lengths)).toBeLessThanOrEqual(22);
    });

    it('spreads the lengths over the whole range', () => {
        const lengths = MANY_IDS.map((id) => varySkeleton(id).chars);
        expect(Math.min(...lengths)).toBe(8);
        expect(Math.max(...lengths)).toBe(22);
    });

    it('gives a whole number of characters', () => {
        const lengths = MANY_IDS.map((id) => varySkeleton(id).chars);
        expect(lengths.every(Number.isInteger)).toBe(true);
    });

    it('keeps the offset within a quarter of a pass', () => {
        const offsets = MANY_IDS.map((id) => varySkeleton(id).offset);
        expect(Math.min(...offsets)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...offsets)).toBeLessThanOrEqual(0.25);
    });

    it('gives the rows of a track list different lengths', () => {
        const lengths = ROW_IDS.map((id) => varySkeleton(id).chars);
        expect(new Set(lengths).size).toBeGreaterThanOrEqual(6);
    });

    it('gives the rows of a track list different offsets', () => {
        const offsets = ROW_IDS.map((id) => varySkeleton(id).offset);
        expect(new Set(offsets).size).toBeGreaterThanOrEqual(6);
    });

    it('gives an empty seed a length in the range', () => {
        const { chars } = varySkeleton('');
        expect(chars).toBeGreaterThanOrEqual(8);
        expect(chars).toBeLessThanOrEqual(22);
    });
});
