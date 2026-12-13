import { describe, expect, it } from 'vitest';

import { ZodError } from 'zod';

import { AppError } from '@/shared/AppError';

import { toRequestError, toSpotifyError } from './toSpotifyError';

const NOW = Date.UTC(2026, 11, 11);

function spotifyError(
    status: number,
    message: string,
    reason?: string,
    headers?: HeadersInit
): Response {
    return Response.json(
        { error: { status, message, ...(reason ? { reason } : {}) } },
        { status, ...(headers ? { headers } : {}) }
    );
}

describe('toSpotifyError', () => {
    it('gives premium_required for a player 403 with that reason', async () => {
        const error = await toSpotifyError(
            spotifyError(
                403,
                'Player command failed: Premium required',
                'PREMIUM_REQUIRED'
            ),
            NOW
        );
        expect(error.code).toBe('premium_required');
    });

    it('gives forbidden for a 403 with no Premium reason', async () => {
        const error = await toSpotifyError(
            spotifyError(403, 'User not registered in the Developer Dashboard'),
            NOW
        );
        expect(error.code).toBe('forbidden');
    });

    it("keeps Spotify's message as the detail", async () => {
        const error = await toSpotifyError(
            spotifyError(403, 'User not registered in the Developer Dashboard'),
            NOW
        );
        expect(error.detail).toBe(
            'User not registered in the Developer Dashboard'
        );
    });

    it('gives no_active_device for a player 404 with that reason', async () => {
        const error = await toSpotifyError(
            spotifyError(
                404,
                'Player command failed: No active device found',
                'NO_ACTIVE_DEVICE'
            ),
            NOW
        );
        expect(error.code).toBe('no_active_device');
    });

    it('gives not_found for a 404 with no reason', async () => {
        const error = await toSpotifyError(
            spotifyError(404, 'Resource not found'),
            NOW
        );
        expect(error.code).toBe('not_found');
    });

    it('gives signed_out for a 401', async () => {
        const error = await toSpotifyError(
            spotifyError(401, 'The access token expired'),
            NOW
        );
        expect(error.code).toBe('signed_out');
    });

    it('gives rate_limited with the wait from Retry-After for a 429', async () => {
        const error = await toSpotifyError(
            spotifyError(429, 'API rate limit exceeded', undefined, {
                'Retry-After': '7',
            }),
            NOW
        );
        expect(error).toMatchObject({ code: 'rate_limited', retryAfter: 7000 });
    });

    it('gives rate_limited for a 503 with Retry-After', async () => {
        const error = await toSpotifyError(
            new Response('', { status: 503, headers: { 'Retry-After': '30' } }),
            NOW
        );
        expect(error).toMatchObject({
            code: 'rate_limited',
            retryAfter: 30_000,
        });
    });

    it('gives unavailable for a 502 with no body', async () => {
        const error = await toSpotifyError(
            new Response('Bad Gateway', { status: 502 }),
            NOW
        );
        expect(error.code).toBe('unavailable');
    });

    it('gives unexpected with the status as the detail for a 400 with a body it cannot read', async () => {
        const error = await toSpotifyError(
            new Response('<html>', { status: 400 }),
            NOW
        );
        expect(error).toMatchObject({ code: 'unexpected', detail: 'HTTP 400' });
    });

    it('marks every error as from Spotify', async () => {
        const error = await toSpotifyError(
            spotifyError(400, 'Invalid limit'),
            NOW
        );
        expect(error.source).toBe('spotify');
    });
});

describe('toRequestError', () => {
    it('keeps an AppError as it is', () => {
        const error = new AppError('signed_out', 'spotify');
        expect(toRequestError(error)).toBe(error);
    });

    it('gives offline when the connection drops during the body', () =>
        expect(toRequestError(new TypeError('network error'))).toMatchObject({
            code: 'offline',
            source: 'spotify',
        }));

    it('gives unavailable when the body takes too long', () =>
        expect(
            toRequestError(
                new DOMException('The operation timed out.', 'TimeoutError')
            )
        ).toMatchObject({ code: 'unavailable', source: 'spotify' }));

    it('gives invalid_response for a body that is not JSON', () =>
        expect(
            toRequestError(new SyntaxError('Unexpected token < in JSON'))
        ).toMatchObject({ code: 'invalid_response', source: 'spotify' }));

    it('gives invalid_response for a body that fails its schema', () =>
        expect(toRequestError(new ZodError([]))).toMatchObject({
            code: 'invalid_response',
            source: 'spotify',
        }));

    it('gives unexpected for any other error', () =>
        expect(toRequestError(new RangeError('bad index'))).toMatchObject({
            code: 'unexpected',
            source: 'spotify',
        }));
});
