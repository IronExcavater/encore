import type { SpotifyScope } from '@/shared/spotifyScopes';

import useAuth from './useAuth';

/** Whether the sign-in gave a permission, so a part of the app can show a fallback without it. */
export default function usePermission(scope: SpotifyScope): boolean {
    return !useAuth().missingScopes.includes(scope);
}
