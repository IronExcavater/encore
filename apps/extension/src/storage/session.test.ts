import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { clearSession, readSession, writeSession } from './session';

const SESSION = {
    accessToken: 'a1',
    refreshToken: 'r1',
    expiresAt: 1_800_000_000_000,
    scope: 'user-read-private',
};

describe('session', () => {
    beforeEach(() => {
        fakeBrowser.reset();
    });

    it('reads back the session it wrote', async () => {
        await writeSession(SESSION);
        expect(await readSession()).toEqual(SESSION);
    });

    it('returns null when no session is stored', async () => {
        expect(await readSession()).toBeNull();
    });

    it('returns null and clears a stored session that fails its check', async () => {
        await fakeBrowser.storage.local.set({
            spotifySession: { accessToken: 1 },
        });
        expect(await readSession()).toBeNull();
        expect(await fakeBrowser.storage.local.get('spotifySession')).toEqual(
            {}
        );
    });

    it('forgets the session when it is cleared', async () => {
        await writeSession(SESSION);
        await clearSession();
        expect(await readSession()).toBeNull();
    });
});
