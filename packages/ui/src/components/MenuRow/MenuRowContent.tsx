import type { CSSProperties, ReactNode } from 'react';
import {
    formatShortcut,
    isApplePlatform,
    readPlatform,
} from '../../helpers/shortcut';
import Text from '../Text/Text';

/** The props that every kind of MenuRow takes. */
export type SharedRowProps = {
    /** The label. It ends in "…" when it is too long. */
    children: ReactNode;
    /** An icon before the label. */
    icon?: ReactNode;
    /** `negative` is for a row that removes or deletes something. */
    tone?: 'neutral' | 'negative';
    /** Whether a click closes the menu. Action and link rows close it, and the other kinds don't. */
    closeOnClick?: boolean | undefined;
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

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
