import { storage } from 'wxt/utils/storage';
import { z } from 'zod';

import { spotifyAuth } from '@/integrations/spotify/auth/spotifyAuth';
import { getProfile } from '@/integrations/spotify/getProfile';
import {
    AppError,
    ERROR_CODES,
    ERROR_SOURCES,
    type ErrorInfo,
} from '@/shared/AppError';
import { toSpotifyScopes, type SpotifyScope } from '@/shared/spotifyScopes';

/** Whether a person is signed in, whether this browser can sign in, and why the last sign-in failed. */
export type AuthStatus = {
    signedIn: boolean;
    canSignIn: boolean;
    error: ErrorInfo | null;
    /** The permissions that the sign-in lacks, because the app asked for them after the person signed in. */
    missingScopes: SpotifyScope[];
};

const errorInfoSchema = z.object({
    code: z.enum(ERROR_CODES),
    source: z.enum(ERROR_SOURCES),
    detail: z.string().optional(),
});

// The popup closes when the sign-in window opens, so the error waits in session storage until it opens again.
const lastErrorItem = storage.defineItem<unknown>('session:signInError');

async function readLastError(): Promise<ErrorInfo | null> {
    const result = errorInfoSchema.safeParse(await lastErrorItem.getValue());
    return result.success ? result.data : null;
}

async function getStatus(): Promise<AuthStatus> {
    return {
        signedIn: await spotifyAuth.isSignedIn(),
        canSignIn: spotifyAuth.isSupported(),
        error: await readLastError(),
        missingScopes: toSpotifyScopes(await spotifyAuth.getMissingScopes()),
    };
}

async function signIn(): Promise<AuthStatus> {
    if (!spotifyAuth.isSupported()) return getStatus();

    await lastErrorItem.removeValue();
    try {
        await spotifyAuth.signIn();
    } catch (error) {
        const appError = AppError.from(error);
        console.error('Sign-in failed', error);
        await lastErrorItem.setValue(appError.toInfo());
        throw appError;
    }
    return getStatus();
}

async function signOut(): Promise<AuthStatus> {
    await spotifyAuth.signOut();
    await lastErrorItem.removeValue();
    return getStatus();
}

/** Sign-in and the signed-in person's profile, for the UI. It never hands out a token. */
export const authService = { getStatus, signIn, signOut, getProfile };

export type AuthService = typeof authService;
