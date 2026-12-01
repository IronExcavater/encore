import AccountMenu from '@/features/auth/AccountMenu';

import type { BarPolicy } from '../resize/types';

type AppBarProps = {
    policy: BarPolicy;
};

export default function AppBar({ policy }: AppBarProps) {
    if (policy === 'hidden') return null;

    return (
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-faint px-3">
            <strong className="truncate text-medium">Encore</strong>
            <AccountMenu />
        </header>
    );
}
