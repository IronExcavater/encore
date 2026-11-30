import { expect, it } from 'vitest';

import { findPageDirection, pageScroll } from './scroll';

it('pages down by most of the viewport from the top', () =>
    expect(pageScroll(0, 320, 1200, 1)).toBe(280));
it('pages up from the bottom', () =>
    expect(pageScroll(880, 320, 1200, -1)).toBe(600));
it('stops at the end', () => expect(pageScroll(800, 320, 1200, 1)).toBe(880));
it('stops at the start', () => expect(pageScroll(100, 320, 1200, -1)).toBe(0));
it('stays at 0 when the viewport is taller than its content', () =>
    expect(pageScroll(0, 600, 400, 1)).toBe(0));

it('pages back for a press before the thumb', () =>
    expect(findPageDirection(40, 100, 160)).toBe(-1));
it('pages on for a press after the thumb', () =>
    expect(findPageDirection(200, 100, 160)).toBe(1));
it('stays for a press on the thumb', () =>
    expect(findPageDirection(130, 100, 160)).toBe(0));
it('stays for a press on the edge of the thumb', () =>
    expect(findPageDirection(160, 100, 160)).toBe(0));
