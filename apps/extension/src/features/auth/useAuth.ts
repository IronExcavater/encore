import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createProxyService } from '@webext-core/proxy-service';

import { AUTH_SERVICE } from '@/shared/services';

import type { AuthStatus } from './authService';
import { toAuthView, type AuthView } from './authView';

const AUTH_STATUS_KEY = ['auth', 'status'] as const;

const auth = createProxyService(AUTH_SERVICE);

/** Where sign-in stands, the error to show, and the actions that change them. */
export type Auth = AuthView & {
    isSigningIn: boolean;
    signIn: () => void;
    signOut: () => void;
};

// Only the sign-in status survives a change of account, because other data belongs to the account it came from.
function isAccountData(query: { queryKey: readonly unknown[] }): boolean {
    return query.queryKey[0] !== AUTH_STATUS_KEY[0];
}

/** The sign-in status and the actions that change it. */
export default function useAuth(): Auth {
    const queryClient = useQueryClient();
    const status = useQuery({
        queryKey: AUTH_STATUS_KEY,
        queryFn: () => auth.getStatus(),
    });
    const setStatus = (next: AuthStatus) =>
        queryClient.setQueryData(AUTH_STATUS_KEY, next);

    const signIn = useMutation({
        mutationFn: () => auth.signIn(),
        onSuccess: (next) => {
            setStatus(next);
            void queryClient.invalidateQueries({ predicate: isAccountData });
        },
    });
    const signOut = useMutation({
        mutationFn: () => auth.signOut(),
        onSuccess: (next) => {
            queryClient.removeQueries({ predicate: isAccountData });
            setStatus(next);
        },
        // Sign-out only clears storage, so a failure is a bug, and the log shows it.
        onError: (error) => console.error('Sign-out failed', error),
    });

    return {
        ...toAuthView({
            status: status.data,
            statusError: status.error,
            signInError: signIn.error,
            isSigningIn: signIn.isPending,
        }),
        isSigningIn: signIn.isPending,
        signIn: () => signIn.mutate(),
        signOut: () => signOut.mutate(),
    };
}
