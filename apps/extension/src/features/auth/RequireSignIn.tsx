import type { ReactNode } from 'react';

import SignInPage from './SignInPage';
import useAuth from './useAuth';

type RequireSignInProps = {
    children: ReactNode;
};

/** Shows the sign-in page until a person is signed in, then its children. */
export default function RequireSignIn({ children }: RequireSignInProps) {
    const { state } = useAuth();

    // The status comes from storage in a moment, so a blank frame is shorter than a spinner.
    if (state === 'loading') return null;
    if (state === 'signed_in') return children;
    return <SignInPage />;
}
