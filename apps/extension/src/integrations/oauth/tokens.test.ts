import { afterEach, describe, expect, it, vi } from 'vitest';

import type { OAuthProvider } from './OAuthProvider';
import { requestTokens, toTokenError } from './tokens';

const PROVIDER: OAuthProvider = {
    source: 'spotify',
    clientId: 'afef2a40753048c289ef0d386067238f',
    authorizeUrl: 'https://accounts.spotify.com/authorize',
    tokenUrl: 'https://accounts.spotify.com/api/token',
    scopes: ['user-read-private'],
    storageKey: 'local:spotifyTokens',
};

const TOKEN = {
    access_token: 'a2',
    token_type: 'Bearer',
    expires_in: 3600,
    scope: 'user-read-private',
};

function answerWith(response: () => Response) {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => response());
    vi.stubGlobal('fetch', fetch);
    return fetch;
}

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('requestTokens', () => {
    it('sends the grant with the client id and returns tokens with their expiry', async () => {
        vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
        const fetch = answerWith(() =>
            Response.json({ ...TOKEN, refresh_token: 'r2' })
        );
        const tokens = await requestTokens(PROVIDER, {
            grant_type: 'authorization_code',
            code: 'xyz',
            redirect_uri: 'https://abc.chromiumapp.org/',
            code_verifier: 'v',
        });
        expect(tokens).toEqual({
            accessToken: 'a2',
            refreshToken: 'r2',
            expiresAt: 1_000_000 + 3_600_000,
            scope: 'user-read-private',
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

    const PREVIOUS = {
        accessToken: 'a1',
        refreshToken: 'r1',
        expiresAt: 0,
        scope: 'user-read-private user-read-currently-playing',
    };

    it('keeps the old refresh token when the provider sends no new one', async () => {
        answerWith(() => Response.json(TOKEN));
        const tokens = await requestTokens(
            PROVIDER,
            { grant_type: 'refresh_token', refresh_token: 'r1' },
            PREVIOUS
        );
        expect(tokens.refreshToken).toBe('r1');
    });

    it('keeps the old scope when a refresh sends none', async () => {
        const { scope: _scope, ...noScope } = TOKEN;
        answerWith(() => Response.json(noScope));
        const tokens = await requestTokens(
            PROVIDER,
            { grant_type: 'refresh_token', refresh_token: 'r1' },
            PREVIOUS
        );
        expect(tokens.scope).toBe(PREVIOUS.scope);
    });

    it('maps a failed network request to offline', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => {
                throw new TypeError('Failed to fetch');
            })
        );
        await expect(
            requestTokens(PROVIDER, {
                grant_type: 'refresh_token',
                refresh_token: 'r1',
            })
        ).rejects.toMatchObject({ code: 'offline', source: 'spotify' });
    });

    it('throws invalid_response for a token without an access token', async () => {
        answerWith(() => Response.json({ token_type: 'Bearer' }));
        await expect(
            requestTokens(PROVIDER, {
                grant_type: 'refresh_token',
                refresh_token: 'r1',
            })
        ).rejects.toMatchObject({
            code: 'invalid_response',
            source: 'spotify',
        });
    });
});

describe('toTokenError', () => {
    const invalidGrant = () =>
        Response.json(
            {
                error: 'invalid_grant',
                error_description: 'Refresh token revoked',
            },
            { status: 400 }
        );

    it('signs out when a refresh token is no longer valid', async () => {
        expect(
            await toTokenError(invalidGrant(), 'spotify', 'refresh_token')
        ).toMatchObject({ code: 'signed_out', source: 'spotify' });
    });

    it('fails the sign-in, with the reason, when a code is no longer valid', async () => {
        expect(
            await toTokenError(invalidGrant(), 'spotify', 'authorization_code')
        ).toMatchObject({
            code: 'sign_in_failed',
            detail: 'Refresh token revoked',
        });
    });

    it('maps a 429 to rate_limited with retryAfter', async () => {
        const response = new Response('', {
            status: 429,
            headers: { 'Retry-After': '5' },
        });
        expect(
            await toTokenError(response, 'spotify', 'refresh_token')
        ).toMatchObject({ code: 'rate_limited', retryAfter: 5000 });
    });

    it('maps a 503 to unavailable', async () => {
        expect(
            await toTokenError(
                new Response('', { status: 503 }),
                'spotify',
                'refresh_token'
            )
        ).toMatchObject({ code: 'unavailable', source: 'spotify' });
    });

    it('keeps the error code as the detail when there is no description', async () => {
        const response = Response.json(
            { error: 'invalid_client' },
            { status: 400 }
        );
        expect(
            await toTokenError(response, 'spotify', 'authorization_code')
        ).toMatchObject({ code: 'sign_in_failed', detail: 'invalid_client' });
    });
});
