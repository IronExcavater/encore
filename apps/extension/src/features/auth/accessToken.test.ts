import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { readSession, writeSession } from '@/storage/session';

import { forceRefresh, getAccessToken } from './accessToken';

const NOW = 1_800_000_000_000;

function storeSession(expiresAt: number) {
    return writeSession({
        accessToken: 'a1',
        refreshToken: 'r1',
        expiresAt,
        scope: 'user-read-private',
    });
}

function stubTokenResponse(response: () => Response) {
    const fetch = vi.fn(async () => response());
    vi.stubGlobal('fetch', fetch);
    return fetch;
}

const NEW_TOKEN = () =>
    Response.json({
        access_token: 'a2',
        token_type: 'Bearer',
        expires_in: 3600,
        scope: 'user-read-private',
    });

beforeEach(() => {
    fakeBrowser.reset();
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('getAccessToken', () => {
    it('returns the stored token without a request while it is fresh', async () => {
        await storeSession(NOW + 10 * 60_000);
        const fetch = stubTokenResponse(NEW_TOKEN);
        expect(await getAccessToken()).toBe('a1');
        expect(fetch).not.toHaveBeenCalled();
    });

    it('refreshes a token that expires within a minute', async () => {
        await storeSession(NOW + 30_000);
        stubTokenResponse(NEW_TOKEN);
        expect(await getAccessToken()).toBe('a2');
    });

    it('refreshes an expired session before it returns a token', async () => {
        await storeSession(NOW - 1);
        stubTokenResponse(NEW_TOKEN);
        expect(await getAccessToken()).toBe('a2');
        expect((await readSession())?.accessToken).toBe('a2');
    });

    it('sends one refresh for two calls at once', async () => {
        await storeSession(NOW - 1);
        const fetch = stubTokenResponse(NEW_TOKEN);
        await Promise.all([getAccessToken(), getAccessToken()]);
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('clears the session and throws signed_out when the refresh token is invalid', async () => {
        await storeSession(NOW - 1);
        stubTokenResponse(() =>
            Response.json({ error: 'invalid_grant' }, { status: 400 })
        );
        await expect(getAccessToken()).rejects.toMatchObject({
            code: 'signed_out',
        });
        expect(await readSession()).toBeNull();
    });

    it('keeps the session when a refresh fails because the network is down', async () => {
        await storeSession(NOW - 1);
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => {
                throw new TypeError('Failed to fetch');
            })
        );
        await expect(getAccessToken()).rejects.toMatchObject({
            code: 'offline',
        });
        expect(await readSession()).not.toBeNull();
    });

    it('throws signed_out when no session is stored', async () => {
        await expect(getAccessToken()).rejects.toMatchObject({
            code: 'signed_out',
        });
    });
});

describe('forceRefresh', () => {
    it('refreshes even a fresh token', async () => {
        await storeSession(NOW + 10 * 60_000);
        stubTokenResponse(NEW_TOKEN);
        expect(await forceRefresh()).toBe('a2');
    });
});
