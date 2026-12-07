import { describe, expect, it } from 'vitest';

import { findPageOffset, findPages } from './paging';

// Twenty covers of 140px with a 12px gap, in a 320px popup.
const SHELF = { viewSize: 320, itemSize: 140, gap: 12, maxOffset: 2708 };

describe('findPages', () => {
    it('puts as many whole items on a page as the view holds', () => {
        const pages = findPages({ ...SHELF, offset: 0 });
        // Two covers and their gaps fit in 320px.
        expect(pages.size).toBe(304);
    });

    it('counts a page for each view of items', () => {
        expect(findPages({ ...SHELF, offset: 0 }).count).toBe(10);
    });

    it('starts on the first page', () => {
        expect(findPages({ ...SHELF, offset: 0 }).current).toBe(0);
    });

    it('finds the page nearest to the offset', () => {
        expect(findPages({ ...SHELF, offset: 610 }).current).toBe(2);
    });

    it('is on the last page at the end, also when that page is short', () => {
        expect(findPages({ ...SHELF, offset: 2708 }).current).toBe(9);
    });

    it('keeps the last page for the end, so a column short of the end is the page before', () => {
        // A snap to the start of the nineteenth album leaves the last album 124px out of view.
        expect(findPages({ ...SHELF, offset: 2584 }).current).toBe(8);
    });

    it('takes an offset a pixel from the end as the end', () => {
        expect(findPages({ ...SHELF, offset: 2707.5 }).current).toBe(9);
    });

    it('has one page when nothing scrolls', () => {
        const pages = findPages({ ...SHELF, maxOffset: 0, offset: 0 });
        expect(pages).toMatchObject({ count: 1, current: 0 });
    });

    it('keeps one item on a page that is narrower than an item', () => {
        expect(findPages({ ...SHELF, viewSize: 100, offset: 0 }).size).toBe(
            152
        );
    });

    it('keeps one page for an item size of zero', () => {
        const pages = findPages({
            ...SHELF,
            itemSize: 0,
            gap: 0,
            offset: 0,
        });
        expect(pages.size).toBe(1);
    });

    it('has one page when the size is not known', () => {
        const pages = findPages({ ...SHELF, maxOffset: NaN, offset: 0 });
        expect(pages.count).toBe(1);
    });
});

describe('findPages at the ends', () => {
    // Four albums in the same popup, so two pages, and a snap can rest between them.
    const SHORT = { ...SHELF, maxOffset: 288 };

    it('is at the start at the first offset', () => {
        expect(findPages({ ...SHORT, offset: 0 }).isStart).toBe(true);
    });

    it('is not at the start when the first album is out of view', () => {
        // The snap rests on the second album, and the first page is still the nearest.
        const pages = findPages({ ...SHORT, offset: 152 });
        expect(pages).toMatchObject({ current: 0, isStart: false });
    });

    it('is not at the end while part of the last album is out of view', () => {
        expect(findPages({ ...SHORT, offset: 152 }).isEnd).toBe(false);
    });

    it('is at the end within a pixel of the last offset', () => {
        expect(findPages({ ...SHORT, offset: 287.5 }).isEnd).toBe(true);
    });

    it('is at both ends when nothing scrolls', () => {
        const pages = findPages({ ...SHORT, maxOffset: 0, offset: 0 });
        expect(pages).toMatchObject({ isStart: true, isEnd: true });
    });
});

describe('findPageOffset', () => {
    const pages = findPages({ ...SHELF, offset: 0 });

    it('starts a page at its first item', () => {
        expect(findPageOffset(3, pages, SHELF.maxOffset)).toBe(912);
    });

    it('ends the last page at the end', () => {
        expect(findPageOffset(9, pages, SHELF.maxOffset)).toBe(2708);
    });

    it('keeps a page past the end on the last page', () => {
        expect(findPageOffset(12, pages, SHELF.maxOffset)).toBe(2708);
    });

    it('keeps a page before the start on the first page', () => {
        expect(findPageOffset(-1, pages, SHELF.maxOffset)).toBe(0);
    });
});
