import { useState } from 'react';

import { CircleUser, KeyRound, LogOut } from '@encore/icons';
import Avatar from '@encore/ui/Avatar';
import Menu from '@encore/ui/Menu';
import MenuRow from '@encore/ui/MenuRow';
import Tooltip from '@encore/ui/Tooltip';

import useProfile from '@/shared/useProfile';

import PermissionsDialog from './PermissionsDialog';
import useAuth from './useAuth';

/** The account button in the app bar, with the person's picture, new permissions and sign-out. */
export default function AccountMenu() {
    const auth = useAuth();
    const profile = useProfile();
    const [isReviewing, setReviewing] = useState(false);
    const isMissing = auth.missingScopes.length > 0;

    // Until the profile loads, or when it fails, the button still works and shows the person icon.
    const name = profile.data ? `Account: ${profile.data.name}` : 'Account';
    return (
        <>
            <Menu
                align="end"
                trigger={
                    <Tooltip>
                        <Avatar
                            size={32}
                            src={profile.data?.imageUrl ?? undefined}
                            render={<button type="button" />}
                            aria-label={name}
                        >
                            <CircleUser />
                        </Avatar>
                    </Tooltip>
                }
            >
                {isMissing && (
                    <MenuRow
                        icon={<KeyRound />}
                        onClick={() => setReviewing(true)}
                    >
                        Review permissions
                    </MenuRow>
                )}
                <MenuRow
                    icon={<LogOut />}
                    tone="negative"
                    onClick={auth.signOut}
                >
                    Sign out
                </MenuRow>
            </Menu>
            <PermissionsDialog
                open={isReviewing}
                onOpenChange={setReviewing}
                scopes={auth.missingScopes}
            />
        </>
    );
}
