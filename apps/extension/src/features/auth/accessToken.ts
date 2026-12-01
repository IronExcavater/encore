import { refreshSession } from '@/integrations/spotify/accounts';
import { AppError } from '@/shared/AppError';
import {
    clearSession,
    readSession,
    writeSession,
    type Session,
} from '@/storage/session';

/** How long before expiry a token counts as expired, so a request never starts with a token that ends during it. */
export const EXPIRY_MARGIN_MS = 60_000;

// Spotify rotates refresh tokens, so two refreshes at once would make one of them fail.
let refreshing: Promise<Session> | null = null;

function refresh(session: Session): Promise<Session> {
    refreshing ??= (async () => {
        try {
            const next = await refreshSession(session.refreshToken);
            await writeSession(next);
            return next;
        } catch (error) {
            const appError = AppError.from(error);
            if (appError.code === 'signed_out') await clearSession();
            throw appError;
        } finally {
            refreshing = null;
        }
    })();
    return refreshing;
}

async function requireSession(): Promise<Session> {
    const session = await readSession();
    if (session === null) throw new AppError('signed_out', 'spotify');
    return session;
}

/** A valid Spotify access token, refreshed first when it is about to expire. Background only. */
export async function getAccessToken(): Promise<string> {
    const session = await requireSession();
    if (Date.now() < session.expiresAt - EXPIRY_MARGIN_MS) {
        return session.accessToken;
    }
    return (await refresh(session)).accessToken;
}

/** Refreshes the token even when it looks valid, after Spotify rejects it. Background only. */
export async function forceRefresh(): Promise<string> {
    return (await refresh(await requireSession())).accessToken;
}
