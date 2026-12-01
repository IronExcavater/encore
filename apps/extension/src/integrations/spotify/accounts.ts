import { z } from 'zod';

import { AppError } from '@/shared/AppError';
import { parseOrThrow } from '@/shared/parseOrThrow';
import { parseRetryAfter } from '@/shared/retryAfter';
import type { Session } from '@/storage/session';

/** Spotify's client ID is public under PKCE, so it is a constant. No client secret exists. */
const SPOTIFY_CLIENT_ID = 'afef2a40753048c289ef0d386067238f';

/** The scopes that sign-in asks for. The lyrics need the current track, so the first sign-in asks for both. */
const SPOTIFY_SCOPES = [
    'user-read-private',
    'user-read-currently-playing',
] as const;

const ACCOUNTS_URL = 'https://accounts.spotify.com';

const tokenResponseSchema = z.object({
    access_token: z.string(),
    token_type: z.string(),
    expires_in: z.number(),
    refresh_token: z.string().optional(),
    scope: z.string().optional(),
});

const errorBodySchema = z.object({
    error: z.string(),
    error_description: z.string().optional(),
});

/** The URL of Spotify's sign-in page for the PKCE flow. */
export function buildAuthorizeUrl(options: {
    redirectUri: string;
    challenge: string;
    state: string;
}): string {
    const url = new URL('/authorize', ACCOUNTS_URL);
    url.search = new URLSearchParams({
        client_id: SPOTIFY_CLIENT_ID,
        response_type: 'code',
        redirect_uri: options.redirectUri,
        code_challenge_method: 'S256',
        code_challenge: options.challenge,
        state: options.state,
        scope: SPOTIFY_SCOPES.join(' '),
    }).toString();
    return url.toString();
}

/** Maps a failed response from Spotify's accounts service to an AppError. */
export async function toAccountsError(response: Response): Promise<AppError> {
    if (response.status === 429) {
        return new AppError('rate_limited', 'spotify', {
            retryAfter: parseRetryAfter(
                response.headers.get('Retry-After'),
                Date.now()
            ),
        });
    }
    if (response.status >= 500) return new AppError('unavailable', 'spotify');

    const body = errorBodySchema.safeParse(
        await response.json().catch(() => null)
    );
    // Spotify answers invalid_grant when the refresh token is revoked or the code has expired.
    if (body.success && body.data.error === 'invalid_grant') {
        return new AppError('signed_out', 'spotify', { cause: body.data });
    }
    // Spotify's error text goes in the cause, for the log only.
    return new AppError('unexpected', 'spotify', {
        cause: body.success ? body.data : response.status,
    });
}

async function requestToken(
    params: Record<string, string>,
    previousRefreshToken?: string
): Promise<Session> {
    let response: Response;
    try {
        response = await fetch(new URL('/api/token', ACCOUNTS_URL), {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                client_id: SPOTIFY_CLIENT_ID,
                ...params,
            }).toString(),
        });
    } catch (error) {
        throw new AppError('offline', 'spotify', { cause: error });
    }
    if (!response.ok) throw await toAccountsError(response);

    const token = parseOrThrow(
        tokenResponseSchema,
        await response.json().catch(() => null),
        'spotify'
    );
    const refreshToken = token.refresh_token ?? previousRefreshToken;
    if (refreshToken === undefined) {
        throw new AppError('invalid_response', 'spotify');
    }
    return {
        accessToken: token.access_token,
        refreshToken,
        expiresAt: Date.now() + token.expires_in * 1000,
        scope: token.scope ?? '',
    };
}

/** Trades the code from the sign-in redirect for a session. */
export function exchangeCode(options: {
    code: string;
    verifier: string;
    redirectUri: string;
}): Promise<Session> {
    return requestToken({
        grant_type: 'authorization_code',
        code: options.code,
        redirect_uri: options.redirectUri,
        code_verifier: options.verifier,
    });
}

/** Gets a new access token. Spotify may also rotate the refresh token. */
export function refreshSession(refreshToken: string): Promise<Session> {
    return requestToken(
        { grant_type: 'refresh_token', refresh_token: refreshToken },
        refreshToken
    );
}
