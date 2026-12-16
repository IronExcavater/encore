import { browser } from 'wxt/browser';
import { storage } from 'wxt/utils/storage';

import { AppError } from '@/shared/AppError';

import { buildAuthorizeUrl, isClosedWindow, parseRedirect } from './authorize';
import type { OAuthProvider } from './OAuthProvider';
import { createVerifier, toCodeChallenge } from './pkce';
import { requestTokens, tokensSchema, type Tokens } from './tokens';

// A token counts as expired a minute early, so a request never starts with a token that ends during it.
const EXPIRY_MARGIN_MS = 60_000;

// The redirect checks of this client have codes of their own, so a person gets words in their place.
const REDIRECT_PROBLEMS: Partial<Record<string, string>> = {
    state_mismatch: "The sign-in answer didn't match this sign-in.",
    missing_code: 'The sign-in answer had no code.',
};

/** Sign-in to one provider, for the background only, so a token never reaches a page. */
export type OAuthClient = {
    /** Whether this browser can open a sign-in window. Safari has no identity API. */
    isSupported: () => boolean;
    isSignedIn: () => Promise<boolean>;
    /** Opens the provider's sign-in page. It returns false when the person cancels or closes the window. */
    signIn: () => Promise<boolean>;
    signOut: () => Promise<void>;
    /** A valid access token, refreshed first when it is about to expire. */
    getAccessToken: () => Promise<string>;
    /** A new access token, after the provider rejects one that looked valid. */
    forceRefresh: () => Promise<string>;
    /** The provider's scopes that the sign-in lacks, because the person signed in before the app asked for them. */
    getMissingScopes: () => Promise<string[]>;
};

/** Sign-in with OAuth 2.0 and PKCE through the browser's identity API, with tokens in local storage. */
export function createOAuthClient(provider: OAuthProvider): OAuthClient {
    const { source } = provider;
    const item = storage.defineItem<unknown>(provider.storageKey);
    // The provider can rotate refresh tokens, so two refreshes at once would make one of them fail.
    let refreshing: Promise<Tokens> | null = null;

    async function readTokens(): Promise<Tokens | null> {
        const stored = await item.getValue();
        if (stored === null) return null;

        const result = tokensSchema.safeParse(stored);
        if (result.success) return result.data;

        await item.removeValue();
        return null;
    }

    async function requireTokens(): Promise<Tokens> {
        const tokens = await readTokens();
        if (tokens === null) throw new AppError('signed_out', source);
        return tokens;
    }

    function refresh(tokens: Tokens): Promise<Tokens> {
        refreshing ??= (async () => {
            try {
                const next = await requestTokens(
                    provider,
                    {
                        grant_type: 'refresh_token',
                        refresh_token: tokens.refreshToken,
                    },
                    tokens
                );
                // A sign-out or a new sign-in during the refresh wins, so the refresh writes only over its own tokens.
                const current = await readTokens();
                if (current === null) throw new AppError('signed_out', source);
                if (current.refreshToken !== tokens.refreshToken)
                    return current;
                await item.setValue(next);
                return next;
            } catch (error) {
                const appError = AppError.from(error);
                if (appError.code === 'signed_out') await item.removeValue();
                throw appError;
            } finally {
                refreshing = null;
            }
        })();
        return refreshing;
    }

    // The browser rejects the flow when the window closes, and that is a choice, not a failure.
    async function openSignInPage(url: string): Promise<string | null> {
        try {
            const redirect = await browser.identity.launchWebAuthFlow({
                url,
                interactive: true,
            });
            return redirect ?? null;
        } catch (error) {
            if (isClosedWindow(error)) return null;
            const detail = error instanceof Error ? error.message : undefined;
            throw new AppError('sign_in_failed', source, {
                detail,
                cause: error,
            });
        }
    }

    async function signIn(): Promise<boolean> {
        // The flow ends in the same worker life, so the verifier and state stay in memory.
        const verifier = createVerifier();
        const state = createVerifier();
        const redirectUri = browser.identity.getRedirectURL();
        const redirect = await openSignInPage(
            buildAuthorizeUrl(provider, {
                redirectUri,
                challenge: await toCodeChallenge(verifier),
                state,
            })
        );
        if (redirect === null) return false;

        const result = parseRedirect(redirect, state);
        // The provider answers Cancel on its page with access_denied.
        if ('error' in result && result.error === 'access_denied') return false;
        if ('error' in result) {
            throw new AppError('sign_in_failed', source, {
                detail:
                    result.description ??
                    REDIRECT_PROBLEMS[result.error] ??
                    result.error,
            });
        }

        const tokens = await requestTokens(provider, {
            grant_type: 'authorization_code',
            code: result.code,
            redirect_uri: redirectUri,
            code_verifier: verifier,
        });
        await item.setValue(tokens);
        return true;
    }

    return {
        isSupported: () =>
            typeof browser.identity?.launchWebAuthFlow === 'function',
        isSignedIn: async () => (await readTokens()) !== null,
        signIn,
        signOut: () => item.removeValue(),
        getAccessToken: async () => {
            const tokens = await requireTokens();
            if (Date.now() < tokens.expiresAt - EXPIRY_MARGIN_MS) {
                return tokens.accessToken;
            }
            return (await refresh(tokens)).accessToken;
        },
        forceRefresh: async () =>
            (await refresh(await requireTokens())).accessToken,
        getMissingScopes: async () => {
            const tokens = await readTokens();
            if (tokens === null) return [];
            const granted = new Set(tokens.scope.split(/\s+/));
            return provider.scopes.filter((scope) => !granted.has(scope));
        },
    };
}
