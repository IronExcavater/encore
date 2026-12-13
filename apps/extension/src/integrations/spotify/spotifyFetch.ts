import { AppError } from '@/shared/AppError';

import { toSpotifyError } from './toSpotifyError';

const TIMEOUT_MS = 10_000;

/** Where the Web API client gets its access token. */
export type TokenSource = {
    getAccessToken: () => Promise<string>;
    /** A new token, after Spotify rejects one that looked valid. */
    forceRefresh: () => Promise<string>;
};

/** A `fetch` for the Web API: it adds the token, tries once more after a 401, and throws an AppError for a failure. */
export function createSpotifyFetch(
    tokens: TokenSource,
    // The global is read at each call, so a test can stub it after this module loads.
    fetchFn: typeof fetch = (input, init) => fetch(input, init)
): typeof fetch {
    async function send(request: Request, token: string): Promise<Response> {
        const authorized = new Request(request, {
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        authorized.headers.set('Authorization', `Bearer ${token}`);
        try {
            return await fetchFn(authorized);
        } catch (error) {
            const isTimeout =
                error instanceof DOMException && error.name === 'TimeoutError';
            throw new AppError(
                isTimeout ? 'unavailable' : 'offline',
                'spotify',
                {
                    cause: error,
                }
            );
        }
    }

    return async (input, init) => {
        const request = new Request(input, init);
        // A request body can be read once, so the retry needs its own copy.
        const retry = request.clone();
        let response = await send(request, await tokens.getAccessToken());
        // Spotify can revoke a token before it expires, so one refresh is worth a try.
        if (response.status === 401) {
            response = await send(retry, await tokens.forceRefresh());
        }
        if (!response.ok) throw await toSpotifyError(response, Date.now());
        return response;
    };
}
