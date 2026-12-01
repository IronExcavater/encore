import { describe, expect, it } from 'vitest';

import { buildAuthorizeUrl, isClosedWindow, parseRedirect } from './authorize';
import type { OAuthProvider } from './OAuthProvider';

const PROVIDER: OAuthProvider = {
    source: 'spotify',
    clientId: 'afef2a40753048c289ef0d386067238f',
    authorizeUrl: 'https://accounts.spotify.com/authorize',
    tokenUrl: 'https://accounts.spotify.com/api/token',
    scopes: ['user-read-private', 'user-read-currently-playing'],
    storageKey: 'local:spotifyTokens',
};

describe('buildAuthorizeUrl', () => {
    it('asks for a code with PKCE, the state and the scopes', () => {
        const url = new URL(
            buildAuthorizeUrl(PROVIDER, {
                redirectUri: 'https://abc.chromiumapp.org/',
                challenge: 'c',
                state: 's',
            })
        );
        expect(url.origin + url.pathname).toBe(
            'https://accounts.spotify.com/authorize'
        );
        expect(Object.fromEntries(url.searchParams)).toEqual({
            client_id: 'afef2a40753048c289ef0d386067238f',
            response_type: 'code',
            redirect_uri: 'https://abc.chromiumapp.org/',
            code_challenge_method: 'S256',
            code_challenge: 'c',
            state: 's',
            scope: 'user-read-private user-read-currently-playing',
        });
    });
});

describe('parseRedirect', () => {
    it('reads the code when the state matches', () => {
        expect(
            parseRedirect(
                'https://abc.chromiumapp.org/?code=xyz&state=s1',
                's1'
            )
        ).toEqual({ code: 'xyz' });
    });

    it('reads an error and its description', () => {
        expect(
            parseRedirect(
                'https://abc.chromiumapp.org/?error=invalid_scope&error_description=Unknown+scope&state=s1',
                's1'
            )
        ).toEqual({ error: 'invalid_scope', description: 'Unknown scope' });
    });

    it('rejects a redirect whose state does not match', () => {
        expect(
            parseRedirect(
                'https://abc.chromiumapp.org/?code=xyz&state=other',
                's1'
            )
        ).toEqual({ error: 'state_mismatch' });
    });

    it('rejects a redirect with neither a code nor an error', () => {
        expect(
            parseRedirect('https://abc.chromiumapp.org/?state=s1', 's1')
        ).toEqual({ error: 'missing_code' });
    });
});

describe('isClosedWindow', () => {
    it("knows Chrome's message for a closed sign-in window", () => {
        expect(
            isClosedWindow(new Error('The user did not approve access.'))
        ).toBe(true);
    });

    it("knows Firefox's message for a closed sign-in window", () => {
        expect(
            isClosedWindow(new Error('User cancelled or denied access.'))
        ).toBe(true);
    });

    it('treats a page that failed to load as a failure, not a close', () => {
        expect(
            isClosedWindow(new Error('Authorization page could not be loaded.'))
        ).toBe(false);
    });
});
