import type { SpotifyScope } from '@/shared/spotifyScopes';

import { hasPermission } from './hasPermission';
import useAuth from './useAuth';

/** Whether the sign-in gave a permission, so a part of the app can show a fallback without it. */
export default function usePermission(scope: SpotifyScope): boolean {
    const auth = useAuth();
    return hasPermission(auth.state, auth.missingScopes, scope);
}
