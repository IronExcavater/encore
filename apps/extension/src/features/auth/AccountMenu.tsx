import { CircleUser, LogOut } from '@encore/icons';
import Avatar from '@encore/ui/Avatar';
import Menu from '@encore/ui/Menu';
import MenuRow from '@encore/ui/MenuRow';
import Tooltip from '@encore/ui/Tooltip';

import useProfile from '@/shared/useProfile';

import useAuth from './useAuth';

/** The account button in the app bar, with the person's picture and sign-out. */
export default function AccountMenu() {
    const auth = useAuth();
    const profile = useProfile();

    // Until the profile loads, or when it fails, the button still works and shows the person icon.
    const name = profile.data ? `Account: ${profile.data.name}` : 'Account';
    return (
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
            <MenuRow icon={<LogOut />} tone="negative" onClick={auth.signOut}>
                Sign out
            </MenuRow>
        </Menu>
    );
}
