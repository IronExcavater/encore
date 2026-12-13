import { z } from 'zod';

import { AppError, type ErrorCode } from '@/shared/AppError';
import { parseRetryAfter } from '@/shared/retryAfter';

// Spotify's player endpoints add a reason, which tells Premium and device failures apart from other ones.
const errorBodySchema = z.object({
    error: z.object({
        message: z.string(),
        reason: z.string().optional(),
    }),
});

const REASON_CODES: Partial<Record<string, ErrorCode>> = {
    PREMIUM_REQUIRED: 'premium_required',
    NO_ACTIVE_DEVICE: 'no_active_device',
};

// A 403 is also the answer for a user outside the app's allowlist, so only the reason means Premium.
const STATUS_CODES: Partial<Record<number, ErrorCode>> = {
    401: 'signed_out',
    403: 'forbidden',
    404: 'not_found',
};

/** Maps a failed Web API response to an AppError, with Spotify's own words as the detail. */
export async function toSpotifyError(
    response: Response,
    now: number
): Promise<AppError> {
    const retryAfter = parseRetryAfter(
        response.headers.get('Retry-After'),
        now
    );
    const isBusy =
        response.status === 429 ||
        (response.status === 503 && retryAfter !== undefined);
    if (isBusy) return new AppError('rate_limited', 'spotify', { retryAfter });
    if (response.status >= 500) return new AppError('unavailable', 'spotify');

    const body = errorBodySchema.safeParse(
        await response.json().catch(() => null)
    );
    if (!body.success) {
        return new AppError('unexpected', 'spotify', {
            detail: `HTTP ${response.status}`,
        });
    }

    const { message, reason } = body.data.error;
    const code =
        (reason === undefined ? undefined : REASON_CODES[reason]) ??
        STATUS_CODES[response.status] ??
        'unexpected';
    return new AppError(code, 'spotify', { detail: message });
}
