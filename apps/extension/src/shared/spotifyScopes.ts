/** Every Spotify scope that the app asks for, so the UI can name what a sign-in lacks. */
export const SPOTIFY_SCOPES = [
    'user-read-private',
    'user-read-playback-state',
    'user-modify-playback-state',
] as const;

export type SpotifyScope = (typeof SPOTIFY_SCOPES)[number];

/** Narrows the provider's scope names to the app's scopes. */
export function toSpotifyScopes(scopes: readonly string[]): SpotifyScope[] {
    return SPOTIFY_SCOPES.filter((scope) => scopes.includes(scope));
}
