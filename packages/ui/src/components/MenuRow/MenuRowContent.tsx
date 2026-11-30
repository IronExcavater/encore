import type { ReactNode } from 'react';
import {
    formatShortcut,
    isApplePlatform,
    readPlatform,
} from '../../helpers/shortcut';
import Text from '../Text/Text';

type MenuRowContentProps = {
    icon?: ReactNode;
    children: ReactNode;
    shortcut?: string | undefined;
    /** The mark at the end of the row, like a chevron or a check mark. */
    end?: ReactNode;
};

/** The slots of a menu row: the icon, the label, the shortcut and the mark at the end. */
export default function MenuRowContent({
    icon,
    children,
    shortcut,
    end,
}: MenuRowContentProps) {
    return (
        <>
            {icon !== undefined && (
                <span data-part="icon" aria-hidden>
                    {icon}
                </span>
            )}
            <Text inline data-part="label">
                {children}
            </Text>
            {/* The keys don't work until IRO-25, so a screen reader doesn't announce them yet. */}
            {shortcut !== undefined && (
                <Text inline render={<kbd />} data-part="shortcut" aria-hidden>
                    {formatShortcut(shortcut, isApplePlatform(readPlatform()))}
                </Text>
            )}
            {end}
        </>
    );
}
