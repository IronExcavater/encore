import { CircleUser, LogOut } from '@encore/icons';
import Button from '@encore/ui/Button';
import Menu from '@encore/ui/Menu';
import MenuRow from '@encore/ui/MenuRow';
import Tooltip from '@encore/ui/Tooltip';

import useAuth from './useAuth';

/** The account button in the app bar, with sign-out. It shows only while a person is signed in. */
export default function AccountMenu() {
    const auth = useAuth();
    if (auth.state !== 'signed_in') return null;

    return (
        <Menu
            align="end"
            trigger={
                <Tooltip
                    trigger={
                        <Button
                            variant="tertiary"
                            icon={<CircleUser />}
                            aria-label="Account"
                        />
                    }
                />
            }
        >
            <MenuRow icon={<LogOut />} onClick={auth.signOut}>
                Sign out
            </MenuRow>
        </Menu>
    );
}
