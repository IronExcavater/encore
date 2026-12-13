import Text from '@encore/ui/Text';

import icon from '@/assets/icon.svg';
import AccountMenu from '@/features/auth/AccountMenu';

import type { BarPolicy } from '../resize/types';

type AppBarProps = {
    policy: BarPolicy;
};

export default function AppBar({ policy }: AppBarProps) {
    if (policy === 'hidden') return null;

    return (
        <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-faint px-3">
            <div className="flex min-w-0 items-center gap-2">
                <img src={icon} alt="" draggable={false} className="size-6" />
                <Text className="truncate font-bold">Encore</Text>
            </div>
            <AccountMenu />
        </header>
    );
}
