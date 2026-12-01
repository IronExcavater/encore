import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { createProxyService } from '@webext-core/proxy-service';

import { AUTH_SERVICE } from '@/shared/services';

import type { AuthStatus } from './authService';

/** The query key of the sign-in status, so a sign-in or sign-out can set it at once. */
export const AUTH_STATUS_KEY = ['auth', 'status'] as const;

const auth = createProxyService(AUTH_SERVICE);

/** Whether a person is signed in to Spotify. */
export default function useAuthStatus(): UseQueryResult<AuthStatus> {
    return useQuery({
        queryKey: AUTH_STATUS_KEY,
        queryFn: () => auth.getStatus(),
    });
}
