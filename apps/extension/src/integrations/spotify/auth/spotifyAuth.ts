import { createOAuthClient } from '@/integrations/oauth/oauthClient';

/** Sign-in to Spotify, for the background only. `getAccessToken` gives the token for Web API calls. */
export const spotifyAuth = createOAuthClient({
    source: 'spotify',
    clientId: 'afef2a40753048c289ef0d386067238f',
    authorizeUrl: 'https://accounts.spotify.com/authorize',
    tokenUrl: 'https://accounts.spotify.com/api/token',
    // The lyrics need the current track, so the first sign-in asks for both scopes at once.
    scopes: ['user-read-private', 'user-read-currently-playing'],
    storageKey: 'local:spotifyTokens',
});
