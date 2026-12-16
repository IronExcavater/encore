import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createProxyService } from '@webext-core/proxy-service';

import { AppError } from '@/shared/AppError';
import { AUTH_SERVICE } from '@/shared/services';
import type { SpotifyScope } from '@/shared/spotifyScopes';

import type { AuthStatus } from './authService';

const AUTH_STATUS_KEY = ['auth', 'status'] as const;

const auth = createProxyService(AUTH_SERVICE);

// One empty list keeps one identity between renders, so an effect that reads it doesn't run again.
const NO_SCOPES: readonly SpotifyScope[] = [];

/** `loading` lasts until the background answers. */
export type AuthState = 'loading' | 'signed_out' | 'signed_in';

/** Where sign-in stands, the error to show, and the actions that change them. */
export type Auth = {
    state: AuthState;
    /** Whether this browser can open a sign-in window. Safari has no identity API. */
    canSignIn: boolean;
    error: AppError | null;
    isSigningIn: boolean;
    /** The permissions that the sign-in lacks. */
    missingScopes: readonly SpotifyScope[];
    signIn: () => void;
    signOut: () => void;
};

// Only the sign-in status survives a change of account, because other data belongs to the account it came from.
function isAccountData(query: { queryKey: readonly unknown[] }): boolean {
    return query.queryKey[0] !== AUTH_STATUS_KEY[0];
}

// A status that fails to load still offers a sign-in, and a failed refetch keeps the last status.
function readState(status: AuthStatus | undefined, failed: boolean): AuthState {
    if (status !== undefined)
        return status.signedIn ? 'signed_in' : 'signed_out';
    return failed ? 'signed_out' : 'loading';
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

    // A new failure is newer than one that waited in storage, and a new try hides both until it ends.
    const failure = signIn.error ?? status.error ?? status.data?.error ?? null;
    const showsError = failure !== null && !signIn.isPending;
    return {
        state: readState(status.data, status.isError),
        canSignIn: status.data?.canSignIn ?? true,
        error: showsError ? AppError.from(failure) : null,
        isSigningIn: signIn.isPending,
        missingScopes: status.data?.missingScopes ?? NO_SCOPES,
        signIn: () => signIn.mutate(),
        signOut: () => signOut.mutate(),
    };
}
