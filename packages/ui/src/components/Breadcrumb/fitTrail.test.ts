import { describe, expect, it } from 'vitest';

import { countFolded } from './fitTrail';

// Home, Library, Artists, Lumen Fields and Paper Satellites, with a 4px gap: 336px in all.
const ALBUM_TRAIL = [48, 72, 64, 96, 40];
const SHARED = { items: ALBUM_TRAIL, menu: 40, gap: 4 };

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

    it('keeps the first page and the current page when nothing fits', () => {
        expect(countFolded({ ...SHARED, available: 0 })).toBe(3);
    });

    it('folds every page between the first and the current one when the line has no width', () => {
        expect(countFolded({ ...SHARED, available: Number.NaN })).toBe(3);
    });

    it('folds nothing in a trail of two pages', () => {
        expect(countFolded({ ...SHARED, items: [48, 40], available: 0 })).toBe(
            0
        );
    });

    it('folds nothing in an empty trail', () => {
        expect(countFolded({ ...SHARED, items: [], available: 0 })).toBe(0);
    });
});
