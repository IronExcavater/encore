import { storage } from 'wxt/utils/storage';
import { z } from 'zod';

import { ERROR_CODES, ERROR_SOURCES } from '@/shared/AppError';

const sessionSchema = z.object({
    accessToken: z.string(),
    refreshToken: z.string(),
    /** When the access token expires, in milliseconds since the epoch. */
    expiresAt: z.number(),
    scope: z.string(),
});

/** The Spotify sign-in. Only the background reads it, so a token never reaches a page. */
export type Session = z.infer<typeof sessionSchema>;

// The refresh token must survive a browser restart, so the session is in local storage.
const sessionItem = storage.defineItem<unknown>('local:spotifySession');

/** The stored session, or null. A session that fails its check is cleared. */
export async function readSession(): Promise<Session | null> {
    const stored = await sessionItem.getValue();
    if (stored === null) return null;

    const result = sessionSchema.safeParse(stored);
    if (result.success) return result.data;

    await sessionItem.removeValue();
    return null;
}

export async function writeSession(session: Session): Promise<void> {
    await sessionItem.setValue(session);
}

export async function clearSession(): Promise<void> {
    await sessionItem.removeValue();
}

const signInErrorSchema = z.object({
    code: z.enum(ERROR_CODES),
    source: z.enum(ERROR_SOURCES),
});

/** Why the last sign-in failed. */
export type SignInError = z.infer<typeof signInErrorSchema>;

// The popup closes when Spotify's sign-in window opens, so the error waits here until the popup opens again.
const signInErrorItem = storage.defineItem<unknown>('session:signInError');

/** The last sign-in failure in this browser session, or null. */
export async function readSignInError(): Promise<SignInError | null> {
    const result = signInErrorSchema.safeParse(
        await signInErrorItem.getValue()
    );
    return result.success ? result.data : null;
}

export async function writeSignInError(error: SignInError): Promise<void> {
    await signInErrorItem.setValue(error);
}

export async function clearSignInError(): Promise<void> {
    await signInErrorItem.removeValue();
}
