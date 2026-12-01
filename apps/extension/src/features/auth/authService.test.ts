import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { readSession, writeSession } from '@/storage/session';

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

describe('authService.signIn', () => {
    const REDIRECT = 'https://abc.chromiumapp.org/';
    const TOKEN = {
        access_token: 'a1',
        token_type: 'Bearer',
        expires_in: 3600,
        refresh_token: 'r1',
        scope: 'user-read-private user-read-currently-playing',
    };

    // Spotify sends the state of the sign-in back, so the stub reads it from the sign-in URL.
    function redirectWith(params: (state: string) => Record<string, string>) {
        vi.spyOn(fakeBrowser.identity, 'launchWebAuthFlow').mockImplementation(
            async ({ url }) => {
                const state = new URL(url).searchParams.get('state') ?? '';
                return `${REDIRECT}?${new URLSearchParams(params(state))}`;
            }
        );
    }

    function closeWindowWith(message: string) {
        vi.spyOn(fakeBrowser.identity, 'launchWebAuthFlow').mockRejectedValue(
            new Error(message)
        );
    }

    function answerTokenRequest(response: () => Response) {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => response())
        );
    }

    beforeEach(() => {
        fakeBrowser.reset();
        vi.spyOn(fakeBrowser.identity, 'getRedirectURL').mockReturnValue(
            REDIRECT
        );
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('stores the session after Spotify redirects with a code', async () => {
        redirectWith((state) => ({ code: 'xyz', state }));
        answerTokenRequest(() => Response.json(TOKEN));
        expect(await authService.signIn()).toEqual({ state: 'signed_in' });
        expect((await readSession())?.accessToken).toBe('a1');
    });

    it('stays signed out without an error when the person cancels on Spotify', async () => {
        redirectWith((state) => ({ error: 'access_denied', state }));
        expect(await authService.signIn()).toEqual({
            state: 'signed_out',
            canSignIn: true,
        });
    });

    it('stays signed out without an error when the person closes the sign-in window', async () => {
        closeWindowWith('The user did not approve access.');
        expect(await authService.signIn()).toEqual({
            state: 'signed_out',
            canSignIn: true,
        });
    });

    it('throws when the sign-in page can not load', async () => {
        closeWindowWith('Authorization page could not be loaded.');
        await expect(authService.signIn()).rejects.toMatchObject({
            code: 'unexpected',
            source: 'spotify',
        });
    });

    it('throws when Spotify redirects with an error other than a cancel', async () => {
        redirectWith((state) => ({ error: 'invalid_scope', state }));
        await expect(authService.signIn()).rejects.toMatchObject({
            code: 'unexpected',
            source: 'spotify',
        });
    });

    it('remembers a failed sign-in so the popup shows it when it opens again', async () => {
        redirectWith((state) => ({ code: 'xyz', state }));
        answerTokenRequest(() => new Response('', { status: 503 }));
        await expect(authService.signIn()).rejects.toMatchObject({
            code: 'unavailable',
        });
        expect(await authService.getStatus()).toEqual({
            state: 'signed_out',
            canSignIn: true,
            lastError: { code: 'unavailable', source: 'spotify' },
        });
    });

    it('forgets the last failure after a sign-in that works', async () => {
        redirectWith((state) => ({ error: 'invalid_scope', state }));
        await authService.signIn().catch(() => undefined);
        redirectWith((state) => ({ code: 'xyz', state }));
        answerTokenRequest(() => Response.json(TOKEN));
        await authService.signIn();
        await authService.signOut();
        expect(await authService.getStatus()).toEqual({
            state: 'signed_out',
            canSignIn: true,
        });
    });
});
