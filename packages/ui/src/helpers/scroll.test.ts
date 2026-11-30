import { expect, it } from 'vitest';

import { pageScroll } from './scroll';

it('pages down by most of the viewport from the top', () =>
    expect(pageScroll(0, 320, 1200, 1)).toBe(280));
it('pages up from the bottom', () =>
    expect(pageScroll(880, 320, 1200, -1)).toBe(600));
it('stops at the end', () => expect(pageScroll(800, 320, 1200, 1)).toBe(880));
it('stops at the start', () => expect(pageScroll(100, 320, 1200, -1)).toBe(0));
it('stays at 0 when the viewport is taller than its content', () =>
    expect(pageScroll(0, 600, 400, 1)).toBe(0));
