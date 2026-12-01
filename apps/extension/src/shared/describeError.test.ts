import { describe, expect, it } from 'vitest';

import { AppError } from './AppError';
import { describeError } from './describeError';

describe('describeError', () => {
    it('says the connection failed for offline', () => {
        expect(describeError(new AppError('offline', 'lrclib')).title).toBe(
            "Can't connect to LRCLIB. Check your connection."
        );
    });

    it('names the service that does not respond for unavailable', () => {
        expect(describeError(new AppError('unavailable', 'lrclib')).title).toBe(
            "LRCLIB isn't responding. Try again later."
        );
    });

    it('asks to sign in for signed_out', () => {
        expect(describeError(new AppError('signed_out', 'spotify')).title).toBe(
            'Sign in with Spotify to continue.'
        );
    });

    it('says which service could not finish a sign-in', () => {
        expect(
            describeError(new AppError('sign_in_failed', 'spotify')).title
        ).toBe("Spotify couldn't finish the sign-in.");
    });

    it('passes the detail of the error on', () => {
        const error = new AppError('sign_in_failed', 'spotify', {
            detail: 'Authorization page could not be loaded.',
        });
        expect(describeError(error).detail).toBe(
            'Authorization page could not be loaded.'
        );
    });

    it('has no detail when the error has none', () => {
        expect(describeError(new AppError('offline', 'genius')).detail).toBe(
            undefined
        );
    });
});
