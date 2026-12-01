import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    buildAuthorizeUrl,
    exchangeCode,
    refreshSession,
    toAccountsError,
} from './accounts';

const TOKEN = {
    access_token: 'a2',
    token_type: 'Bearer',
    expires_in: 3600,
    scope: 'user-read-private user-read-currently-playing',
};

function stubFetch(response: () => Response | Promise<Response>) {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => response());
    vi.stubGlobal('fetch', fetch);
    return fetch;
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('buildAuthorizeUrl', () => {
    it('builds the authorize URL with PKCE, state and the scopes', () => {
        const url = new URL(
            buildAuthorizeUrl({
                redirectUri: 'https://abc.chromiumapp.org/',
                challenge: 'c',
                state: 's',
            })
        );
        expect(url.origin + url.pathname).toBe(
            'https://accounts.spotify.com/authorize'
        );
        expect(Object.fromEntries(url.searchParams)).toEqual({
            client_id: 'afef2a40753048c289ef0d386067238f',
            response_type: 'code',
            redirect_uri: 'https://abc.chromiumapp.org/',
            code_challenge_method: 'S256',
            code_challenge: 'c',
            state: 's',
            scope: 'user-read-private user-read-currently-playing',
        });
    });
});

describe('toAccountsError', () => {
    it('maps invalid_grant to signed_out', async () => {
        const response = Response.json(
            {
                error: 'invalid_grant',
                error_description: 'Refresh token revoked',
            },
            { status: 400 }
        );
        expect(await toAccountsError(response)).toMatchObject({
            code: 'signed_out',
            source: 'spotify',
        });
    });

    it('maps a 429 to rate_limited with retryAfter', async () => {
        const response = new Response('', {
            status: 429,
            headers: { 'Retry-After': '5' },
        });
        expect(await toAccountsError(response)).toMatchObject({
            code: 'rate_limited',
            retryAfter: 5000,
        });
    });

    it('maps a 503 to unavailable', async () => {
        expect(
            await toAccountsError(new Response('', { status: 503 }))
        ).toMatchObject({ code: 'unavailable', source: 'spotify' });
    });

    it('maps any other 400 to unexpected', async () => {
        const response = Response.json(
            { error: 'invalid_client' },
            { status: 400 }
        );
        expect(await toAccountsError(response)).toMatchObject({
            code: 'unexpected',
        });
    });
});

describe('token requests', () => {
    it('exchanges a code for a session with its expiry', async () => {
        vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
        const fetch = stubFetch(() =>
            Response.json({ ...TOKEN, refresh_token: 'r2' })
        );
        const session = await exchangeCode({
            code: 'xyz',
            verifier: 'v',
            redirectUri: 'https://abc.chromiumapp.org/',
        });
        expect(session).toEqual({
            accessToken: 'a2',
            refreshToken: 'r2',
            expiresAt: 1_000_000 + 3_600_000,
            scope: TOKEN.scope,
        });
        const body = new URLSearchParams(
            String(fetch.mock.calls[0]?.[1]?.body)
        );
        expect(Object.fromEntries(body)).toEqual({
            client_id: 'afef2a40753048c289ef0d386067238f',
            grant_type: 'authorization_code',
            code: 'xyz',
            redirect_uri: 'https://abc.chromiumapp.org/',
            code_verifier: 'v',
        });
    });

    it('keeps the old refresh token when Spotify does not send a new one', async () => {
        stubFetch(() => Response.json(TOKEN));
        expect((await refreshSession('r1')).refreshToken).toBe('r1');
    });

    it('maps a failed network request to offline', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => {
                throw new TypeError('Failed to fetch');
            })
        );
        await expect(refreshSession('r1')).rejects.toMatchObject({
            code: 'offline',
            source: 'spotify',
        });
    });

    it('throws invalid_response for a token response without an access token', async () => {
        stubFetch(() => Response.json({ token_type: 'Bearer' }));
        await expect(refreshSession('r1')).rejects.toMatchObject({
            code: 'invalid_response',
            source: 'spotify',
        });
    });
});
