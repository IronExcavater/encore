import Button from '@encore/ui/Button';
import Dialog from '@encore/ui/Dialog';
import Notice from '@encore/ui/Notice';
import Text from '@encore/ui/Text';

import { describeError } from '@/shared/describeError';
import type { SpotifyScope } from '@/shared/spotifyScopes';

import { PERMISSION_REASONS } from './permissionReasons';
import useAuth from './useAuth';

export type PermissionsDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The permissions that the sign-in lacks. */
    scopes: readonly SpotifyScope[];
};

/** Says why Encore needs each new Spotify permission, and signs in again to get them. */
export default function PermissionsDialog({
    open,
    onOpenChange,
    scopes,
}: PermissionsDialogProps) {
    const auth = useAuth();
    const error = auth.error && describeError(auth.error);

    return (
        // The dialog closes by itself when a sign-in gives every permission.
        <Dialog open={open && scopes.length > 0} onOpenChange={onOpenChange}>
            <Dialog.Title>Allow new permissions</Dialog.Title>
            <Dialog.Description>
                Spotify asks you again so that Encore can:
            </Dialog.Description>
            <ul className="grid gap-2">
                {scopes.map((scope) => (
                    <li key={scope} className="grid">
                        <Text className="font-bold">
                            {PERMISSION_REASONS[scope].name}
                        </Text>
                        <Text className="text-subdued">
                            {PERMISSION_REASONS[scope].reason}
                        </Text>
                    </li>
                ))}
            </ul>
            {error && (
                <Notice tone="negative" detail={error.detail}>
                    {error.title}
                </Notice>
            )}
            <div className="flex justify-end gap-2">
                <Dialog.Close>
                    <Button variant="tertiary">Not now</Button>
                </Dialog.Close>
                {/* A sign-in without a sign-out first keeps the old permissions when the person cancels. */}
                <Button
                    variant="primary"
                    tone="accent"
                    loading={auth.isSigningIn}
                    loadingLabel="Signing in"
                    onClick={auth.signIn}
                >
                    Sign in again
                </Button>
            </div>
        </Dialog>
    );
}
