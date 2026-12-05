import { describe, expect, it } from 'vitest';

import { fitsLimit } from './textLimit';

describe('fitsLimit', () => {
    it('lets a note grow up to the limit', () => {
        expect(fitsLimit(59, 60, 60)).toBe(true);
    });

    it('stops a note from growing past the limit', () => {
        expect(fitsLimit(60, 61, 60)).toBe(false);
    });

    it('keeps a saved draft that is already past the limit', () => {
        expect(fitsLimit(37, 37, 20)).toBe(true);
    });

    it('lets a person shorten a draft that is past the limit', () => {
        expect(fitsLimit(37, 36, 20)).toBe(true);
    });

    it('stops a draft past the limit from growing', () => {
        expect(fitsLimit(37, 38, 20)).toBe(false);
    });

    it('stops any text when the limit is zero', () => {
        expect(fitsLimit(0, 1, 0)).toBe(false);
    });
});
