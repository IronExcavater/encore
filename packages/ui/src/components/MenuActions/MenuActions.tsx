import type { CSSProperties, ReactNode } from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import clsx from 'clsx';

export type MenuActionsProps = Omit<
    BaseMenu.Group.Props,
    'className' | 'style' | 'children' | 'render'
> & {
    /** MenuRows with an icon. The strip shows their icons, and a screen reader still reads each label. */
    children: ReactNode;
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

/**
 * A strip of menu rows side by side, like Queue, Like and Share at the top of a menu. ← and → move along it, and
 * ↑ and ↓ leave it. Give it an `aria-label`, and wrap each row in a Tooltip to show its label.
 */
export default function MenuActions({
    children,
    className,
    ...props
}: MenuActionsProps) {
    return (
        <BaseMenu.Group
            {...props}
            className={clsx('menu-actions', className)}
            data-inline=""
        >
            {children}
        </BaseMenu.Group>
    );
}
