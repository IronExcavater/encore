import { storage } from 'wxt/utils/storage';
import { z } from 'zod';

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
