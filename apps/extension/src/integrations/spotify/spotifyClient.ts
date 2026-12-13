import { ZodError } from 'zod';

import { spotifyAuth } from './auth/spotifyAuth';
import { createClient, createConfig } from './generated/client';
import { createSpotifyFetch } from './spotifyFetch';
import { toRequestError } from './toSpotifyError';

/** The Web API client, for the background only. Every failure it throws is an AppError. */
export const spotifyClient = createClient(
    createConfig({
        baseUrl: 'https://api.spotify.com/v1',
        fetch: createSpotifyFetch(spotifyAuth),
        throwOnError: true,
    })
);

// The SDK reads and checks the body after fetch returns, so a failure there becomes an AppError here.
spotifyClient.interceptors.error.use((error) => {
    if (import.meta.env.DEV && error instanceof ZodError) {
        console.error(
            'Spotify sent data that failed its check',
            error.issues.map((issue) => issue.path.join('.'))
        );
    }
    return toRequestError(error);
});
