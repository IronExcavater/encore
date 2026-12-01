import { browser } from 'wxt/browser';

import {
    buildAuthorizeUrl,
    exchangeCode,
} from '@/integrations/spotify/accounts';
import { clearSession, readSession, writeSession } from '@/storage/session';

import { createVerifier, toCodeChallenge } from './pkce';

/** Whether a person is signed in, and whether this browser can sign in at all. */
export type AuthStatus =
    { state: 'signed_in' } | { state: 'signed_out'; canSignIn: boolean };

// Safari has no identity API, so it can't sign in until the website relays the redirect.
function canSignIn(): boolean {
    return typeof browser.identity?.launchWebAuthFlow === 'function';
}

function signedOut(): AuthStatus {
    return { state: 'signed_out', canSignIn: canSignIn() };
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
    return (await readSession()) === null
        ? signedOut()
        : { state: 'signed_in' };
}

async function signIn(): Promise<AuthStatus> {
    if (!canSignIn()) return signedOut();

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
    } catch {
        // The browser rejects when the person closes the sign-in window, which is a choice, not an error.
        return signedOut();
    }
    if (redirect === undefined) return signedOut();

    const result = parseAuthRedirect(redirect, state);
    if ('error' in result) return signedOut();

    await writeSession(
        await exchangeCode({ code: result.code, verifier, redirectUri })
    );
    return { state: 'signed_in' };
}

async function signOut(): Promise<AuthStatus> {
    await clearSession();
    return signedOut();
}

/** Sign-in for the UI. It never hands out a token. */
export const authService = { getStatus, signIn, signOut };

export type AuthService = typeof authService;
