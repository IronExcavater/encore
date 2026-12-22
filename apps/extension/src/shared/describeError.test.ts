import { describe, expect, it } from 'vitest';

import { AppError } from './AppError';
import { describeError } from './describeError';

describe('describeError', () => {
    it('says the connection failed for offline', () => {
        expect(describeError(new AppError('offline', 'extension')).title).toBe(
            "Can't connect to Encore. Check your connection."
        );
    });

    it('names the service that does not respond for unavailable', () => {
        expect(
            describeError(new AppError('unavailable', 'extension')).title
        ).toBe("Encore isn't responding. Try again later.");
    });

    it('passes the detail of the error on', () => {
        const error = new AppError('forbidden', 'extension', {
            detail: 'Authorization page could not be loaded.',
        });
        expect(describeError(error).detail).toBe(
            'Authorization page could not be loaded.'
        );
    });

    it('has no detail when the error has none', () => {
        expect(describeError(new AppError('offline', 'extension')).detail).toBe(
            undefined
        );
    });
});
