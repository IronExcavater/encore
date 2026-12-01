import { AppError } from '@/shared/AppError';

import type { AuthStatus } from './authService';

/** Where sign-in stands, and the error to show, from what the hooks know. */
export type AuthView = {
    /** `loading` until the background answers, and `unsupported` in a browser that can't open a sign-in window. */
    state: 'loading' | 'signed_out' | 'signed_in' | 'unsupported';
    error: AppError | null;
};

/** Picks the state and the error to show from the status query and the sign-in mutation. */
export function toAuthView(input: {
    status: AuthStatus | undefined;
    statusError: unknown;
    signInError: unknown;
    isSigningIn: boolean;
}): AuthView {
    const { status, statusError, signInError, isSigningIn } = input;
    let state: AuthView['state'] = status?.canSignIn
        ? 'signed_out'
        : 'unsupported';
    // A status that failed to load still lets a person try to sign in, and a failed refetch keeps the last status.
    if (status === undefined) {
        state = statusError === null ? 'loading' : 'signed_out';
    } else if (status.signedIn) {
        state = 'signed_in';
    }

    // A new failure is newer than one that waited in storage, and a new try hides both until it ends.
    const failure = signInError ?? statusError ?? status?.error ?? null;
    const error =
        failure === null || isSigningIn ? null : AppError.from(failure);
    return { state, error };
}
