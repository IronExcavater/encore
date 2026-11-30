import { describe, expect, it } from 'vitest';

import { AppError } from './AppError';
import { describeError } from './describeError';

describe('describeError', () => {
    it('says the connection failed for offline', () => {
        expect(describeError(new AppError('offline', 'lrclib'))).toBe(
            "Can't connect to LRCLIB. Check your connection."
        );
    });

    it('names the service that does not respond for unavailable', () => {
        expect(describeError(new AppError('unavailable', 'lrclib'))).toBe(
            "LRCLIB isn't responding. Try again later."
        );
    });

    it('asks to sign in for signed_out', () => {
        expect(describeError(new AppError('signed_out', 'spotify'))).toBe(
            'Sign in with Spotify to continue.'
        );
    });

    it('names Spotify when it does not allow an account', () => {
        expect(describeError(new AppError('forbidden', 'spotify'))).toBe(
            "Spotify doesn't allow this."
        );
    });
});
