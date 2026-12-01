import Button from '@encore/ui/Button';
import Text from '@encore/ui/Text';

import { AppError } from '@/shared/AppError';
import { describeError } from '@/shared/describeError';

import useSignIn from './useSignIn';

type SignInPanelProps = {
    /** Whether this browser can open Spotify's sign-in page. Safari can't yet. */
    canSignIn: boolean;
};

/** Asks a signed-out person to sign in with Spotify. */
export default function SignInPanel({ canSignIn }: SignInPanelProps) {
    const signIn = useSignIn();

    if (!canSignIn) {
        return (
            <Text render={<p />} className="p-4 text-subdued">
                Sign-in isn't available in this browser yet.
            </Text>
        );
    }

    return (
        <div className="flex flex-col items-start gap-3 p-4">
            <Text render={<p />}>
                Sign in with Spotify to see your music and its lyrics.
            </Text>
            <Button
                variant="primary"
                tone="accent"
                loading={signIn.isPending}
                loadingLabel="Signing in"
                onClick={() => signIn.mutate()}
            >
                Sign in with Spotify
            </Button>
            {signIn.isError && (
                <Text render={<p />} role="alert" className="text-subdued">
                    {describeError(AppError.from(signIn.error))}
                </Text>
            )}
        </div>
    );
}
