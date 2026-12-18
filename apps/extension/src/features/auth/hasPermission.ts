import type { SpotifyScope } from '@/shared/spotifyScopes';

import type { AuthState } from './useAuth';

/** Whether the account that is signed in gave a scope. A person who is not signed in has no scope. */
export function hasPermission(
    state: AuthState,
    missingScopes: readonly SpotifyScope[],
    scope: SpotifyScope
): boolean {
    return state === 'signed_in' && !missingScopes.includes(scope);
}
