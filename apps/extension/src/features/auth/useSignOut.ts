import {
    useMutation,
    useQueryClient,
    type UseMutationResult,
} from '@tanstack/react-query';
import { createProxyService } from '@webext-core/proxy-service';

import { AUTH_SERVICE } from '@/shared/services';

import type { AuthStatus } from './authService';
import { AUTH_STATUS_KEY } from './useAuthStatus';

const auth = createProxyService(AUTH_SERVICE);

/** Forgets the Spotify session and everything that was loaded with it. */
export default function useSignOut(): UseMutationResult<AuthStatus> {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: () => auth.signOut(),
        onSuccess: (status) => {
            queryClient.removeQueries({
                predicate: (query) => query.queryKey[0] !== 'auth',
            });
            queryClient.setQueryData(AUTH_STATUS_KEY, status);
        },
    });
}
