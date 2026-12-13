import { describe, expect, it } from 'vitest';

import { greetFor } from './greeting';

describe('greetFor', () => {
    it('says good morning from 5 am', () => {
        expect(greetFor(5)).toBe('Good morning');
    });

    it('says good afternoon from noon', () => {
        expect(greetFor(12)).toBe('Good afternoon');
    });

    it('says good evening from 6 pm', () => {
        expect(greetFor(18)).toBe('Good evening');
    });

    it('says good evening in the night before 5 am', () => {
        expect(greetFor(4)).toBe('Good evening');
    });

    it('says good evening at midnight', () => {
        expect(greetFor(0)).toBe('Good evening');
    });
});
