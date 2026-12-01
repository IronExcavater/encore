import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { writeSession } from '@/storage/session';

import { authService, parseAuthRedirect } from './authService';

describe('parseAuthRedirect', () => {
    it('reads the code when the state matches', () => {
        expect(
            parseAuthRedirect(
                'https://abc.chromiumapp.org/?code=xyz&state=s1',
                's1'
            )
        ).toEqual({ code: 'xyz' });
    });

    it('reads access_denied from the redirect as an error, not a code', () => {
        expect(
            parseAuthRedirect(
                'https://abc.chromiumapp.org/?error=access_denied&state=s1',
                's1'
            )
        ).toEqual({ error: 'access_denied' });
    });

    it('rejects a redirect whose state does not match', () => {
        expect(
            parseAuthRedirect(
                'https://abc.chromiumapp.org/?code=xyz&state=other',
                's1'
            )
        ).toEqual({ error: 'state_mismatch' });
    });

    it('rejects a redirect with neither a code nor an error', () => {
        expect(
            parseAuthRedirect('https://abc.chromiumapp.org/?state=s1', 's1')
        ).toEqual({ error: 'missing_code' });
    });
});

describe('authService', () => {
    beforeEach(() => {
        fakeBrowser.reset();
    });

    it('reports signed in while a session is stored', async () => {
        await writeSession({
            accessToken: 'a1',
            refreshToken: 'r1',
            expiresAt: 0,
            scope: '',
        });
        expect(await authService.getStatus()).toEqual({ state: 'signed_in' });
    });

    it('reports signed out after sign-out', async () => {
        await writeSession({
            accessToken: 'a1',
            refreshToken: 'r1',
            expiresAt: 0,
            scope: '',
        });
        expect((await authService.signOut()).state).toBe('signed_out');
    });
});
