import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { createProxyService } from '@webext-core/proxy-service';

import type { Profile } from './profile';
import { AUTH_SERVICE } from './services';

const PROFILE_KEY = ['profile'] as const;

const auth = createProxyService(AUTH_SERVICE);

/** The signed-in person's profile, for parts of the app that show only after a sign-in. */
export default function useProfile(): UseQueryResult<Profile> {
    return useQuery({
        queryKey: PROFILE_KEY,
        queryFn: () => auth.getProfile(),
    });
}
