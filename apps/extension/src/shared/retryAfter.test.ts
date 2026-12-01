import { describe, expect, it } from 'vitest';

import { parseRetryAfter } from './retryAfter';

describe('parseRetryAfter', () => {
    it('reads seconds from Retry-After', () => {
        expect(parseRetryAfter('2', 0)).toBe(2000);
    });

    it('reads an HTTP date from Retry-After', () => {
        expect(
            parseRetryAfter(
                'Wed, 02 Dec 2026 00:00:05 GMT',
                Date.parse('Wed, 02 Dec 2026 00:00:00 GMT')
            )
        ).toBe(5000);
    });

    it('waits no time for a date in the past', () => {
        expect(
            parseRetryAfter(
                'Wed, 02 Dec 2026 00:00:00 GMT',
                Date.parse('Wed, 02 Dec 2026 00:00:05 GMT')
            )
        ).toBe(0);
    });

    it('ignores a Retry-After it cannot read', () => {
        expect(parseRetryAfter('soon', 0)).toBeUndefined();
    });

    it('ignores a missing Retry-After', () => {
        expect(parseRetryAfter(null, 0)).toBeUndefined();
    });
});
