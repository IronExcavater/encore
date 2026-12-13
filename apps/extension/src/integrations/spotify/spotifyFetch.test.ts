import { describe, expect, it, vi } from 'vitest';

import { createSpotifyFetch, type TokenSource } from './spotifyFetch';

const PROFILE_URL = 'https://api.spotify.com/v1/me';

function createTokens(): TokenSource {
    return {
        getAccessToken: vi.fn(async () => 'token-1'),
        forceRefresh: vi.fn(async () => 'token-2'),
    };
}

function readAuthorization(fetchFn: ReturnType<typeof vi.fn>, call: number) {
    const request = fetchFn.mock.calls[call]?.[0];
    return request instanceof Request
        ? request.headers.get('Authorization')
        : null;
}

const EXPIRED = () =>
    Response.json(
        { error: { status: 401, message: 'The access token expired' } },
        { status: 401 }
    );

describe('createSpotifyFetch', () => {
    it('sends the access token as a bearer token', async () => {
        const fetchFn = vi.fn(async () => Response.json({ id: 'nicla' }));
        const spotifyFetch = createSpotifyFetch(createTokens(), fetchFn);
        await spotifyFetch(PROFILE_URL);
        expect(readAuthorization(fetchFn, 0)).toBe('Bearer token-1');
    });

    it('refreshes the token once and sends the request again after a 401', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(EXPIRED())
            .mockResolvedValueOnce(Response.json({ id: 'nicla' }));
        const spotifyFetch = createSpotifyFetch(createTokens(), fetchFn);
        const response = await spotifyFetch(PROFILE_URL);
        expect(response.status).toBe(200);
        expect(readAuthorization(fetchFn, 1)).toBe('Bearer token-2');
    });

    it('sends the same body again on the retry', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(EXPIRED())
            .mockResolvedValueOnce(new Response(null, { status: 204 }));
        const spotifyFetch = createSpotifyFetch(createTokens(), fetchFn);
        await spotifyFetch('https://api.spotify.com/v1/me/player/play', {
            method: 'PUT',
            body: JSON.stringify({ position_ms: 30_000 }),
        });
        const retry = fetchFn.mock.calls[1]?.[0];
        expect(retry instanceof Request ? await retry.text() : null).toBe(
            '{"position_ms":30000}'
        );
    });

    it('throws signed_out when the refreshed token gets a 401 too', async () => {
        const fetchFn = vi.fn(async () => EXPIRED());
        const spotifyFetch = createSpotifyFetch(createTokens(), fetchFn);
        await expect(spotifyFetch(PROFILE_URL)).rejects.toMatchObject({
            code: 'signed_out',
        });
    });

    it('throws the mapped error for a failed response', async () => {
        const fetchFn = vi.fn(async () =>
            Response.json(
                {
                    error: {
                        status: 403,
                        message: 'Premium required',
                        reason: 'PREMIUM_REQUIRED',
                    },
                },
                { status: 403 }
            )
        );
        const spotifyFetch = createSpotifyFetch(createTokens(), fetchFn);
        await expect(spotifyFetch(PROFILE_URL)).rejects.toMatchObject({
            code: 'premium_required',
            source: 'spotify',
        });
    });

    it('throws offline when the network fails', async () => {
        const fetchFn = vi.fn(async () => {
            throw new TypeError('Failed to fetch');
        });
        const spotifyFetch = createSpotifyFetch(createTokens(), fetchFn);
        await expect(spotifyFetch(PROFILE_URL)).rejects.toMatchObject({
            code: 'offline',
        });
    });

    it('throws unavailable when Spotify takes too long', async () => {
        const fetchFn = vi.fn(async () => {
            throw new DOMException('The operation timed out.', 'TimeoutError');
        });
        const spotifyFetch = createSpotifyFetch(createTokens(), fetchFn);
        await expect(spotifyFetch(PROFILE_URL)).rejects.toMatchObject({
            code: 'unavailable',
        });
    });

    it('passes the signed_out error on when no session exists', async () => {
        const tokens = createTokens();
        vi.mocked(tokens.getAccessToken).mockRejectedValue(
            Object.assign(new Error('spotify signed_out'), {
                code: 'signed_out',
            })
        );
        const fetchFn = vi.fn<typeof fetch>();
        const spotifyFetch = createSpotifyFetch(tokens, fetchFn);
        await expect(spotifyFetch(PROFILE_URL)).rejects.toMatchObject({
            code: 'signed_out',
        });
        expect(fetchFn).not.toHaveBeenCalled();
    });
});
