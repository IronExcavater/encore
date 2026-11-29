import { describe, expect, it } from 'vitest';

import { fitFadeDepth } from './fade';

describe('fitFadeDepth', () => {
    it('keeps the depth of a box that is long enough', () => {
        expect(fitFadeDepth(24, 300)).toBe('24px');
    });

    it('keeps a fade to a quarter of a short box, so its line stays clear', () => {
        // A one-line marquee that moves up is only as tall as its line.
        expect(fitFadeDepth(24, 20)).toBe('5px');
    });

    it('keeps a depth in other units to a quarter of a short box', () => {
        expect(fitFadeDepth('2rem', 20)).toBe('min(2rem, 5px)');
    });

    it('keeps the depth before the box is measured', () => {
        expect(fitFadeDepth(24, 0)).toBe('24px');
    });
});
