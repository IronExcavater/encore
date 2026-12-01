import { z } from 'zod';

import { AppError, type ErrorSource } from '@/shared/AppError';
import { parseOrThrow } from '@/shared/parseOrThrow';
import { parseRetryAfter } from '@/shared/retryAfter';

import type { OAuthProvider } from './OAuthProvider';

export const tokensSchema = z.object({
    accessToken: z.string(),
    refreshToken: z.string(),
    /** When the access token expires, in milliseconds since the epoch. */
    expiresAt: z.number(),
    scope: z.string(),
});

/** A signed-in session. Only the background holds it, so a token never reaches a page. */
export type Tokens = z.infer<typeof tokensSchema>;

/** The grants that the token endpoint takes from a PKCE client. */
export type Grant = 'authorization_code' | 'refresh_token';

const tokenResponseSchema = z.object({
    access_token: z.string(),
    token_type: z.string(),
    expires_in: z.number(),
    refresh_token: z.string().optional(),
    scope: z.string().optional(),
});

// RFC 6749 gives every provider the same error body.
const errorBodySchema = z.object({
    error: z.string(),
    error_description: z.string().optional(),
});

/** Maps a failed response of a token endpoint to an AppError, with the provider's own words as the detail. */
export async function toTokenError(
    response: Response,
    source: ErrorSource,
    grant: Grant
): Promise<AppError> {
    if (response.status === 429) {
        return new AppError('rate_limited', source, {
            retryAfter: parseRetryAfter(
                response.headers.get('Retry-After'),
                Date.now()
            ),
        });
    }
    if (response.status >= 500) return new AppError('unavailable', source);

    const body = errorBodySchema.safeParse(
        await response.json().catch(() => null)
    );
    const detail = body.success
        ? (body.data.error_description ?? body.data.error)
        : `HTTP ${response.status}`;
    // A refresh token that is revoked or expired means a new sign-in, and a bad code means this sign-in failed.
    if (grant === 'refresh_token') {
        const isRevoked = body.success && body.data.error === 'invalid_grant';
        return new AppError(isRevoked ? 'signed_out' : 'unexpected', source, {
            detail,
        });
    }
    return new AppError('sign_in_failed', source, { detail });
}

/** Asks the provider's token endpoint for tokens. A refresh keeps the old refresh token and scope when no new ones come. */
export async function requestTokens(
    provider: OAuthProvider,
    params: Record<string, string> & { grant_type: Grant },
    previous?: Tokens
): Promise<Tokens> {
    const { source } = provider;
    let response: Response;
    try {
        response = await fetch(provider.tokenUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                client_id: provider.clientId,
                ...params,
            }).toString(),
        });
    } catch (error) {
        throw new AppError('offline', source, { cause: error });
    }
    if (!response.ok) {
        throw await toTokenError(response, source, params.grant_type);
    }

    const token = parseOrThrow(
        tokenResponseSchema,
        await response.json().catch(() => null),
        source
    );
    const refreshToken = token.refresh_token ?? previous?.refreshToken;
    if (refreshToken === undefined) {
        throw new AppError('invalid_response', source, {
            detail: 'The token response has no refresh token.',
        });
    }
    return {
        accessToken: token.access_token,
        refreshToken,
        expiresAt: Date.now() + token.expires_in * 1000,
        // RFC 6749 says a missing scope is the scope that the client already has.
        scope: token.scope ?? previous?.scope ?? '',
    };
}
