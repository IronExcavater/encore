import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { authService } from './authService';

const REDIRECT = 'https://abc.chromiumapp.org/';
const TOKEN = {
    access_token: 'a1',
    token_type: 'Bearer',
    expires_in: 3600,
    refresh_token: 'r1',
    scope: 'user-read-private user-read-playback-state user-modify-playback-state',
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

function failToLoad() {
    vi.spyOn(fakeBrowser.identity, 'launchWebAuthFlow').mockRejectedValue(
        new Error('Authorization page could not be loaded.')
    );
}

beforeEach(() => {
    fakeBrowser.reset();
    vi.spyOn(fakeBrowser.identity, 'getRedirectURL').mockReturnValue(REDIRECT);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json(TOKEN))
    );
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('authService', () => {
    it('reports a signed-out browser that can sign in, with no error', async () => {
        expect(await authService.getStatus()).toEqual({
            signedIn: false,
            canSignIn: true,
            error: null,
            missingScopes: [],
        });
    });

    it('reports signed in after a sign-in that works', async () => {
        redirectWith((state) => ({ code: 'xyz', state }));
        expect(await authService.signIn()).toEqual({
            signedIn: true,
            canSignIn: true,
            error: null,
            missingScopes: [],
        });
    });

    it('stays signed out with no error when the person cancels', async () => {
        redirectWith((state) => ({ error: 'access_denied', state }));
        expect(await authService.signIn()).toEqual({
            signedIn: false,
            canSignIn: true,
            error: null,
            missingScopes: [],
        });
    });

    it('keeps a failed sign-in with its detail, so the popup shows it when it opens again', async () => {
        failToLoad();
        await expect(authService.signIn()).rejects.toMatchObject({
            code: 'sign_in_failed',
        });
        expect((await authService.getStatus()).error).toEqual({
            code: 'sign_in_failed',
            source: 'spotify',
            detail: 'Authorization page could not be loaded.',
        });
    });

    it('forgets the last failure when a new sign-in starts', async () => {
        failToLoad();
        await authService.signIn().catch(() => undefined);
        redirectWith((state) => ({ error: 'access_denied', state }));
        await authService.signIn();
        expect((await authService.getStatus()).error).toBeNull();
    });

    it("gives the signed-in person's profile from Spotify", async () => {
        redirectWith((state) => ({ code: 'xyz', state }));
        await authService.signIn();
        vi.stubGlobal(
            'fetch',
            vi.fn(async () =>
                Response.json({
                    account_id: 'aB3dE5fG7h',
                    id: 'nicla',
                    display_name: 'Niclas',
                    images: [],
                })
            )
        );
        expect(await authService.getProfile()).toEqual({
            accountId: 'aB3dE5fG7h',
            name: 'Niclas',
            imageUrl: null,
        });
    });

    it('throws signed_out for the profile when no one is signed in', async () => {
        await expect(authService.getProfile()).rejects.toMatchObject({
            code: 'signed_out',
        });
    });

    it('reports the scopes that a sign-in from before playback lacks', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () =>
                Response.json({
                    ...TOKEN,
                    scope: 'user-read-private user-read-currently-playing',
                })
            )
        );
        redirectWith((state) => ({ code: 'xyz', state }));
        expect((await authService.signIn()).missingScopes).toEqual([
            'user-read-playback-state',
            'user-modify-playback-state',
        ]);
    });

    it('reports signed out after sign-out', async () => {
        redirectWith((state) => ({ code: 'xyz', state }));
        await authService.signIn();
        expect((await authService.signOut()).signedIn).toBe(false);
    });
});
