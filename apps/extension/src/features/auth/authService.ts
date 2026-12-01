import { browser } from 'wxt/browser';

import {
    buildAuthorizeUrl,
    exchangeCode,
} from '@/integrations/spotify/accounts';
import { AppError } from '@/shared/AppError';
import {
    clearSession,
    clearSignInError,
    readSession,
    readSignInError,
    writeSession,
    writeSignInError,
    type SignInError,
} from '@/storage/session';

import { createVerifier, toCodeChallenge } from './pkce';

// Browsers report a closed sign-in window only through the message: Chrome says "did not approve", Firefox "cancelled".
const CLOSED_WINDOW = /did not approve|cancel/i;

/** Whether a person is signed in, whether this browser can sign in at all, and why the last sign-in failed. */
export type AuthStatus =
    | { state: 'signed_in' }
    | {
          state: 'signed_out';
          canSignIn: boolean;
          lastError?: SignInError | undefined;
      };

// Safari has no identity API, so it can't sign in until the website relays the redirect.
function canSignIn(): boolean {
    return typeof browser.identity?.launchWebAuthFlow === 'function';
}

function signedOut(): Extract<AuthStatus, { state: 'signed_out' }> {
    return { state: 'signed_out', canSignIn: canSignIn() };
}

function isClosedWindow(error: unknown): boolean {
    return error instanceof Error && CLOSED_WINDOW.test(error.message);
}

/** Reads the code from Spotify's redirect, after a check that it answers this sign-in. */
export function parseAuthRedirect(
    url: string,
    state: string
): { code: string } | { error: string } {
    const params = new URL(url).searchParams;
    if (params.get('state') !== state) return { error: 'state_mismatch' };

    const error = params.get('error');
    if (error !== null) return { error };

    const code = params.get('code');
    return code === null ? { error: 'missing_code' } : { code };
}

async function getStatus(): Promise<AuthStatus> {
    if ((await readSession()) !== null) return { state: 'signed_in' };

    const lastError = await readSignInError();
    return lastError === null ? signedOut() : { ...signedOut(), lastError };
}

async function authorize(): Promise<AuthStatus> {
    // The flow ends in the same worker life, so the verifier and state stay in memory.
    const verifier = createVerifier();
    const state = createVerifier();
    const redirectUri = browser.identity.getRedirectURL();
    const url = buildAuthorizeUrl({
        redirectUri,
        challenge: await toCodeChallenge(verifier),
        state,
    });

    let redirect: string | undefined;
    try {
        redirect = await browser.identity.launchWebAuthFlow({
            url,
            interactive: true,
        });
    } catch (error) {
        // A closed window is a choice, not a failure.
        if (isClosedWindow(error)) return signedOut();
        throw new AppError('unexpected', 'spotify', { cause: error });
    }
    if (redirect === undefined) return signedOut();

    const result = parseAuthRedirect(redirect, state);
    // Spotify answers Cancel on its page with access_denied.
    if ('error' in result && result.error === 'access_denied') {
        return signedOut();
    }
    if ('error' in result) {
        throw new AppError('unexpected', 'spotify', { cause: result.error });
    }

    await writeSession(
        await exchangeCode({ code: result.code, verifier, redirectUri })
    );
    return { state: 'signed_in' };
}

async function signIn(): Promise<AuthStatus> {
    if (!canSignIn()) return signedOut();

    await clearSignInError();
    try {
        return await authorize();
    } catch (error) {
        const appError = AppError.from(error);
        console.error(
            `Spotify sign-in failed: ${appError.code}`,
            appError.cause
        );
        await writeSignInError({
            code: appError.code,
            source: appError.source,
        });
        throw appError;
    }
}

async function signOut(): Promise<AuthStatus> {
    await clearSession();
    await clearSignInError();
    return signedOut();
}

/** Sign-in for the UI. It never hands out a token. */
export const authService = { getStatus, signIn, signOut };

export type AuthService = typeof authService;
