import { ZodError } from 'zod';

import { AppError } from '@/shared/AppError';

import { spotifyAuth } from './auth/spotifyAuth';
import { createClient, createConfig } from './generated/client';
import { createSpotifyFetch } from './spotifyFetch';

/** The Web API client, for the background only. Every failure it throws is an AppError. */
export const spotifyClient = createClient(
    createConfig({
        baseUrl: 'https://api.spotify.com/v1',
        fetch: createSpotifyFetch(spotifyAuth),
        throwOnError: true,
    })
);

// The generated SDK checks each response with Zod, so a failed check becomes the app's own error here.
spotifyClient.interceptors.error.use((error) => {
    if (!(error instanceof ZodError)) return error;
    if (import.meta.env.DEV) {
        console.error(
            'Spotify sent data that failed its check',
            error.issues.map((issue) => issue.path.join('.'))
        );
    }
    return new AppError('invalid_response', 'spotify', { cause: error });
});
