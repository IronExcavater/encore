import Button from '@encore/ui/Button';
import Form from '@encore/ui/Form';
import Notice from '@encore/ui/Notice';
import Text from '@encore/ui/Text';

import { describeError } from '@/shared/describeError';

import useAuth from './useAuth';

/** What a signed-out person sees: what Encore does, and a button that opens Spotify's sign-in. */
export default function SignInPage() {
    const auth = useAuth();
    const error = auth.error && describeError(auth.error);

    return (
        <div className="flex h-full flex-col justify-center gap-4 p-6">
            <Text render={<h1 />} className="text-large font-bold">
                Encore
            </Text>
            <Text render={<p />} className="text-subdued">
                Synced lyrics and controls for the music you play on Spotify.
            </Text>
            {auth.state === 'unsupported' ? (
                <Notice tone="info">
                    Sign-in isn't available in this browser yet.
                </Notice>
            ) : (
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
            )}
        </div>
    );
}
