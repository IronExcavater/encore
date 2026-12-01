import { useEffect, useRef, type ReactNode } from 'react';

import SignInPage from './SignInPage';
import useAuth from './useAuth';

type RequireSignInProps = {
    children: ReactNode;
};

/** Shows the sign-in page until a person is signed in, then its children. */
export default function RequireSignIn({ children }: RequireSignInProps) {
    const { state } = useAuth();
    const content = useRef<HTMLDivElement>(null);
    const wasSignedOut = useRef(false);

    // The sign-in button goes away after a sign-in, so focus moves to the content in its place.
    useEffect(() => {
        if (state === 'signed_out' || state === 'unsupported') {
            wasSignedOut.current = true;
            return;
        }
        if (state !== 'signed_in' || !wasSignedOut.current) return;
        wasSignedOut.current = false;
        content.current?.focus();
    }, [state]);

    // The status comes from storage in a moment, so a blank frame is shorter than a spinner.
    if (state === 'loading') return null;
    if (state !== 'signed_in') return <SignInPage />;
    return (
        <div ref={content} tabIndex={-1} className="h-full outline-none">
            {children}
        </div>
    );
}
