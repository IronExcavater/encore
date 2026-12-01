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

/** Opens Spotify's sign-in page, then shows the new status. */
export default function useSignIn(): UseMutationResult<AuthStatus> {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: () => auth.signIn(),
        onSuccess: (status) => {
            queryClient.setQueryData(AUTH_STATUS_KEY, status);
            // Data from before the sign-in belongs to no one or another account.
            void queryClient.invalidateQueries({
                predicate: (query) => query.queryKey[0] !== 'auth',
            });
        },
    });
}
