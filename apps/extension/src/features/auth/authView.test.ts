import { describe, expect, it } from 'vitest';

import { AppError } from '@/shared/AppError';

import { toAuthView } from './authView';

const SIGNED_OUT = { signedIn: false, canSignIn: true, error: null };
const SIGNED_IN = { signedIn: true, canSignIn: true, error: null };
const NOTHING = {
    status: undefined,
    statusError: null,
    signInError: null,
    isSigningIn: false,
};

describe('toAuthView', () => {
    it('loads until the status comes', () => {
        expect(toAuthView(NOTHING)).toEqual({ state: 'loading', error: null });
    });

    it('shows the sign-in page with the error when the status fails to load', () => {
        const view = toAuthView({
            ...NOTHING,
            statusError: new Error('No receiver'),
        });
        expect(view.state).toBe('signed_out');
        expect(view.error?.detail).toBe('No receiver');
    });

    it('keeps a signed-in person signed in when a later refetch fails', () => {
        const view = toAuthView({
            ...NOTHING,
            status: SIGNED_IN,
            statusError: new Error('No receiver'),
        });
        expect(view.state).toBe('signed_in');
    });

    it('shows the error that waited in storage', () => {
        const view = toAuthView({
            ...NOTHING,
            status: {
                ...SIGNED_OUT,
                error: {
                    code: 'sign_in_failed',
                    source: 'spotify',
                    detail: 'invalid_scope',
                },
            },
        });
        expect(view.error).toMatchObject({
            code: 'sign_in_failed',
            detail: 'invalid_scope',
        });
    });

    it('shows a new sign-in error before one that waited in storage', () => {
        const view = toAuthView({
            ...NOTHING,
            status: {
                ...SIGNED_OUT,
                error: { code: 'sign_in_failed', source: 'spotify' },
            },
            signInError: new AppError('offline', 'spotify'),
        });
        expect(view.error?.code).toBe('offline');
    });

    it('hides the error while a new sign-in runs', () => {
        const view = toAuthView({
            ...NOTHING,
            status: SIGNED_OUT,
            signInError: new AppError('offline', 'spotify'),
            isSigningIn: true,
        });
        expect(view.error).toBeNull();
    });

    it('is unsupported in a browser that can not sign in', () => {
        expect(
            toAuthView({
                ...NOTHING,
                status: { ...SIGNED_OUT, canSignIn: false },
            }).state
        ).toBe('unsupported');
    });
});
