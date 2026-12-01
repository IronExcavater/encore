import Button from '@encore/ui/Button';
import Text from '@encore/ui/Text';

import SignInPanel from '@/features/auth/SignInPanel';
import useAuthStatus from '@/features/auth/useAuthStatus';
import useSignOut from '@/features/auth/useSignOut';
import { AppError } from '@/shared/AppError';
import { describeError } from '@/shared/describeError';

export default function HomePage() {
    const status = useAuthStatus();
    const signOut = useSignOut();

    if (status.isPending) return null;
    if (status.isError) {
        return (
            <Text render={<p />} role="alert" className="p-4 text-subdued">
                {describeError(AppError.from(status.error))}
            </Text>
        );
    }
    if (status.data.state === 'signed_out') {
        return (
            <SignInPanel
                canSignIn={status.data.canSignIn}
                lastError={status.data.lastError}
            />
        );
    }

    return (
        <div className="flex flex-col items-start gap-3 p-4">
            <Text render={<p />}>Signed in</Text>
            <Button
                loading={signOut.isPending}
                onClick={() => signOut.mutate()}
            >
                Sign out
            </Button>
        </div>
    );
}
