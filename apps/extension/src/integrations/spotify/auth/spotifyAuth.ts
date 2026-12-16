import { createOAuthClient } from '@/integrations/oauth/oauthClient';
import { SPOTIFY_SCOPES } from '@/shared/spotifyScopes';

/** Sign-in to Spotify, for the background only. `getAccessToken` gives the token for Web API calls. */
export const spotifyAuth = createOAuthClient({
    source: 'spotify',
    clientId: 'afef2a40753048c289ef0d386067238f',
    authorizeUrl: 'https://accounts.spotify.com/authorize',
    tokenUrl: 'https://accounts.spotify.com/api/token',
    // A new scope makes each person sign in again, so the list holds every scope that the app calls with.
    scopes: SPOTIFY_SCOPES,
    storageKey: 'local:spotifyTokens',
});
