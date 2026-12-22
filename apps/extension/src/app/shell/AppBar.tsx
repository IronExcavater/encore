import { Settings } from '@encore/icons';
import Button from '@encore/ui/Button';
import Link from '@encore/ui/Link';
import Tooltip from '@encore/ui/Tooltip';

import icon from '@/assets/icon.svg';

import type { BarPolicy } from '../resize/types';

type AppBarProps = {
    policy: BarPolicy;
};

export default function AppBar({ policy }: AppBarProps) {
    if (policy === 'hidden') return null;

    return (
        <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-faint px-3">
            <Link
                href="/capture"
                icon={
                    <img
                        src={icon}
                        alt=""
                        draggable={false}
                        className="size-6"
                    />
                }
                className="flex min-w-0 items-center gap-2 font-bold"
            >
                Encore
            </Link>
            <Tooltip>
                <Button
                    variant="tertiary"
                    icon={<Settings aria-hidden />}
                    aria-label="Settings"
                    render={<Link href="/settings" />}
                />
            </Tooltip>
        </header>
    );
}
