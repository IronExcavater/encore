import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createProxyService } from '@webext-core/proxy-service';

import { AppError } from '@/shared/AppError';
import { AUTH_SERVICE } from '@/shared/services';

import type { AuthStatus } from './authService';

const AUTH_STATUS_KEY = ['auth', 'status'] as const;

const auth = createProxyService(AUTH_SERVICE);

/** Where sign-in stands, for the UI. */
export type Auth = {
    /** `loading` until the background answers, and `unsupported` in a browser that can't open a sign-in window. */
    state: 'loading' | 'signed_out' | 'signed_in' | 'unsupported';
    /** Why the last sign-in failed, or why the status couldn't load. */
    error: AppError | null;
    isSigningIn: boolean;
    signIn: () => void;
    signOut: () => void;
};

function toState(status: AuthStatus | undefined): Auth['state'] {
    if (status === undefined) return 'loading';
    if (status.signedIn) return 'signed_in';
    return status.canSignIn ? 'signed_out' : 'unsupported';
}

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
    });

    // A new failure is newer than one that waited in storage, and a new try hides both until it ends.
    const failure = signIn.error ?? status.error ?? status.data?.error ?? null;
    const error =
        failure === null || signIn.isPending ? null : AppError.from(failure);

    return {
        state: status.isError ? 'signed_out' : toState(status.data),
        error,
        isSigningIn: signIn.isPending,
        signIn: () => signIn.mutate(),
        signOut: () => signOut.mutate(),
    };
}
