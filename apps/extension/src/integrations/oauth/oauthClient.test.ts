import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import type { OAuthProvider } from './OAuthProvider';
import { createOAuthClient } from './oauthClient';

const PROVIDER: OAuthProvider = {
    source: 'spotify',
    clientId: 'afef2a40753048c289ef0d386067238f',
    authorizeUrl: 'https://accounts.spotify.com/authorize',
    tokenUrl: 'https://accounts.spotify.com/api/token',
    scopes: ['user-read-private'],
    storageKey: 'local:spotifyTokens',
};
const REDIRECT = 'https://abc.chromiumapp.org/';
const NOW = 1_800_000_000_000;

const TOKEN = (accessToken: string) =>
    Response.json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: 'r1',
        scope: 'user-read-private',
    });

function answerTokenRequest(response: () => Response) {
    const fetch = vi.fn(async () => response());
    vi.stubGlobal('fetch', fetch);
    return fetch;
}

// The provider sends the state of the sign-in back, so the stub reads it from the sign-in URL.
function redirectWith(params: (state: string) => Record<string, string>) {
    vi.spyOn(fakeBrowser.identity, 'launchWebAuthFlow').mockImplementation(
        async ({ url }) => {
            const state = new URL(url).searchParams.get('state') ?? '';
            return `${REDIRECT}?${new URLSearchParams(params(state))}`;
        }
    );
}

function storeTokens(expiresAt: number) {
    return fakeBrowser.storage.local.set({
        spotifyTokens: {
            accessToken: 'a1',
            refreshToken: 'r1',
            expiresAt,
            scope: 'user-read-private',
        },
    });
}

let client = createOAuthClient(PROVIDER);

beforeEach(() => {
    fakeBrowser.reset();
    client = createOAuthClient(PROVIDER);
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
    vi.spyOn(fakeBrowser.identity, 'getRedirectURL').mockReturnValue(REDIRECT);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('signIn', () => {
    it('stores the tokens after the provider redirects with a code', async () => {
        redirectWith((state) => ({ code: 'xyz', state }));
        answerTokenRequest(() => TOKEN('a1'));
        expect(await client.signIn()).toBe(true);
        expect(await client.isSignedIn()).toBe(true);
    });

    it('returns false when the person cancels on the provider page', async () => {
        redirectWith((state) => ({ error: 'access_denied', state }));
        expect(await client.signIn()).toBe(false);
    });

    it('returns false when the person closes the sign-in window', async () => {
        vi.spyOn(fakeBrowser.identity, 'launchWebAuthFlow').mockRejectedValue(
            new Error('The user did not approve access.')
        );
        expect(await client.signIn()).toBe(false);
    });

    it('fails with the browser message when the sign-in page can not load', async () => {
        vi.spyOn(fakeBrowser.identity, 'launchWebAuthFlow').mockRejectedValue(
            new Error('Authorization page could not be loaded.')
        );
        await expect(client.signIn()).rejects.toMatchObject({
            code: 'sign_in_failed',
            source: 'spotify',
            detail: 'Authorization page could not be loaded.',
        });
    });

    it('fails with the provider description when it redirects with an error', async () => {
        redirectWith((state) => ({
            error: 'invalid_scope',
            error_description: 'Unknown scope',
            state,
        }));
        await expect(client.signIn()).rejects.toMatchObject({
            code: 'sign_in_failed',
            detail: 'Unknown scope',
        });
    });

    it('fails with readable words when the redirect answers another sign-in', async () => {
        redirectWith(() => ({ code: 'xyz', state: 'old' }));
        await expect(client.signIn()).rejects.toMatchObject({
            code: 'sign_in_failed',
            detail: "The sign-in answer didn't match this sign-in.",
        });
    });

    it('passes a failed token request on as it is', async () => {
        redirectWith((state) => ({ code: 'xyz', state }));
        answerTokenRequest(() => new Response('', { status: 503 }));
        await expect(client.signIn()).rejects.toMatchObject({
            code: 'unavailable',
        });
    });
});

describe('getAccessToken', () => {
    it('returns the stored token without a request while it is fresh', async () => {
        await storeTokens(NOW + 10 * 60_000);
        const fetch = answerTokenRequest(() => TOKEN('a2'));
        expect(await client.getAccessToken()).toBe('a1');
        expect(fetch).not.toHaveBeenCalled();
    });

    it('refreshes a token that expires within a minute', async () => {
        await storeTokens(NOW + 30_000);
        answerTokenRequest(() => TOKEN('a2'));
        expect(await client.getAccessToken()).toBe('a2');
    });

    it('refreshes an expired token before it returns one', async () => {
        await storeTokens(NOW - 1);
        answerTokenRequest(() => TOKEN('a2'));
        expect(await client.getAccessToken()).toBe('a2');
        expect(await client.getAccessToken()).toBe('a2');
    });

    it('sends one refresh for two calls at once', async () => {
        await storeTokens(NOW - 1);
        const fetch = answerTokenRequest(() => TOKEN('a2'));
        await Promise.all([client.getAccessToken(), client.getAccessToken()]);
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('signs out and throws signed_out when the refresh token is invalid', async () => {
        await storeTokens(NOW - 1);
        answerTokenRequest(() =>
            Response.json({ error: 'invalid_grant' }, { status: 400 })
        );
        await expect(client.getAccessToken()).rejects.toMatchObject({
            code: 'signed_out',
        });
        expect(await client.isSignedIn()).toBe(false);
    });

    it('stays signed in when a refresh fails because the network is down', async () => {
        await storeTokens(NOW - 1);
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => {
                throw new TypeError('Failed to fetch');
            })
        );
        await expect(client.getAccessToken()).rejects.toMatchObject({
            code: 'offline',
        });
        expect(await client.isSignedIn()).toBe(true);
    });

    it('throws signed_out when nobody is signed in', async () => {
        await expect(client.getAccessToken()).rejects.toMatchObject({
            code: 'signed_out',
        });
    });

    it('signs out when the stored tokens fail their check', async () => {
        await fakeBrowser.storage.local.set({
            spotifyTokens: { accessToken: 1 },
        });
        expect(await client.isSignedIn()).toBe(false);
        expect(await fakeBrowser.storage.local.get('spotifyTokens')).toEqual(
            {}
        );
    });
});

describe('a refresh that ends after a sign-out', () => {
    it('does not bring the tokens back', async () => {
        await storeTokens(NOW - 1);
        let answer: (response: Response) => void = () => undefined;
        vi.stubGlobal(
            'fetch',
            vi.fn(
                () =>
                    new Promise<Response>((resolve) => {
                        answer = resolve;
                    })
            )
        );
        const refresh = client.getAccessToken();
        await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
        await client.signOut();
        answer(TOKEN('a2'));
        await refresh.catch(() => undefined);
        expect(await client.isSignedIn()).toBe(false);
    });
});

describe('forceRefresh', () => {
    it('refreshes even a fresh token', async () => {
        await storeTokens(NOW + 10 * 60_000);
        answerTokenRequest(() => TOKEN('a2'));
        expect(await client.forceRefresh()).toBe('a2');
    });
});

describe('signOut', () => {
    it('forgets the tokens', async () => {
        await storeTokens(NOW + 10 * 60_000);
        await client.signOut();
        expect(await client.isSignedIn()).toBe(false);
    });
});

describe('getMissingScopes', () => {
    const PLAYBACK_PROVIDER: OAuthProvider = {
        ...PROVIDER,
        scopes: ['user-read-private', 'user-read-playback-state'],
    };

    it('lists the scopes that the stored token lacks', async () => {
        client = createOAuthClient(PLAYBACK_PROVIDER);
        await storeTokens(NOW + 10 * 60_000);
        expect(await client.getMissingScopes()).toEqual([
            'user-read-playback-state',
        ]);
    });

    it('lists nothing when the token has every scope in another order', async () => {
        client = createOAuthClient(PLAYBACK_PROVIDER);
        await fakeBrowser.storage.local.set({
            spotifyTokens: {
                accessToken: 'a1',
                refreshToken: 'r1',
                expiresAt: NOW + 10 * 60_000,
                scope: 'user-read-playback-state user-read-private',
            },
        });
        expect(await client.getMissingScopes()).toEqual([]);
    });

    it('lists nothing when nobody is signed in', async () => {
        client = createOAuthClient(PLAYBACK_PROVIDER);
        expect(await client.getMissingScopes()).toEqual([]);
    });

    it('keeps a person signed in when a scope is missing', async () => {
        client = createOAuthClient(PLAYBACK_PROVIDER);
        await storeTokens(NOW + 10 * 60_000);
        expect(await client.isSignedIn()).toBe(true);
    });
});
