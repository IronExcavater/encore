import type { SpotifyScope } from '@/shared/spotifyScopes';

/** One key for a set of missing scopes, so the prompt shows again only when the set changes. */
export function toPromptKey(scopes: readonly SpotifyScope[]): string {
    return [...scopes].sort().join(' ');
}
