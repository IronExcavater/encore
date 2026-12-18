import { describe, expect, it } from 'vitest';

import { countFolded } from './fitTrail';

// Home, Library, Artists, Lumen Fields and Paper Satellites, with a 4px gap: 336px in all.
const ALBUM_TRAIL = [48, 72, 64, 96, 40];
// The first page keeps at least 28px, a piece of its name, while the current page fits whole.
const SHARED = { items: ALBUM_TRAIL, menu: 40, gap: 4, least: 28 };

describe('countFolded', () => {
    it('folds nothing when the trail fits', () => {
        expect(countFolded({ ...SHARED, available: 336 })).toBe(0);
    });

    it('folds the page after the first one when the line is one pixel short', () => {
        expect(countFolded({ ...SHARED, available: 335 })).toBe(1);
    });

    it('counts the menu when it folds pages', () => {
        // Folding Library saves 72px plus a gap, and the menu takes back 40px plus a gap.
        expect(countFolded({ ...SHARED, available: 304 })).toBe(1);
        expect(countFolded({ ...SHARED, available: 303 })).toBe(2);
    });

    it('keeps a piece of the first page while the current page still fits whole', () => {
        // 28px of Home, the menu and Paper Satellites, with three gaps: 116px.
        expect(countFolded({ ...SHARED, available: 116 })).toBe(3);
    });

    it('folds the first page last, when its piece would cut the current page', () => {
        expect(countFolded({ ...SHARED, available: 115 })).toBe(4);
    });

    it('folds every page but the current one when the line has no width', () => {
        expect(countFolded({ ...SHARED, available: Number.NaN })).toBe(4);
    });

    it('folds nothing in a trail of two pages that fits', () => {
        expect(countFolded({ ...SHARED, items: [48, 40], available: 92 })).toBe(
            0
        );
    });

    it('keeps a piece of the first page in a trail of two pages', () => {
        expect(countFolded({ ...SHARED, items: [48, 40], available: 72 })).toBe(
            0
        );
    });

    it('folds the first page of a trail of two pages when its piece would cut the current page', () => {
        expect(countFolded({ ...SHARED, items: [48, 40], available: 71 })).toBe(
            1
        );
    });

    it('folds nothing in an empty trail', () => {
        expect(countFolded({ ...SHARED, items: [], available: 0 })).toBe(0);
    });
});
