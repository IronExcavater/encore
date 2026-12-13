import Button from '@encore/ui/Button';
import Form from '@encore/ui/Form';
import Notice from '@encore/ui/Notice';
import Text from '@encore/ui/Text';

import icon from '@/assets/icon.svg';
import { describeError } from '@/shared/describeError';

import useAuth from './useAuth';

/** What a signed-out person sees in place of the app: what Encore does, and a button that opens Spotify's sign-in. */
export default function SignInPage() {
    const auth = useAuth();
    const error = auth.error && describeError(auth.error);

    return (
        <div className="flex min-h-full flex-col justify-center gap-4 p-6">
            <img src={icon} alt="" draggable={false} className="size-12" />
            <div className="grid gap-1">
                <Text render={<h1 />} className="text-large font-bold">
                    Encore
                </Text>
                <Text render={<p />} className="text-subdued">
                    Playback, your library and playlist tools for Spotify, in
                    any tab.
                </Text>
            </div>
            {auth.canSignIn ? (
                <Form
                    className="grid justify-items-start"
                    error={error?.title}
                    errorDetail={error?.detail}
                    onSubmit={(event) => {
                        event.preventDefault();
                        auth.signIn();
                    }}
                >
                    {/* The page replaces the account menu after a sign-out, so focus starts on its one action. */}
                    <Button
                        autoFocus
                        type="submit"
                        variant="primary"
                        tone="accent"
                        loading={auth.isSigningIn}
                        loadingLabel="Signing in"
                    >
                        Sign in with Spotify
                    </Button>
                </Form>
            ) : (
                <Notice tone="info">
                    This browser can't open Spotify's sign-in window.
                </Notice>
            )}
        </div>
    );
}
