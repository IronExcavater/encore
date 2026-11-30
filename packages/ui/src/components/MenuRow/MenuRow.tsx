import type { CSSProperties, ReactNode } from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import clsx from 'clsx';
import MenuRowContent from './MenuRowContent';

type SharedProps = {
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

type ActionProps = SharedProps &
    Omit<
        BaseMenu.Item.Props,
        'className' | 'style' | 'children' | 'render' | 'closeOnClick'
    > & {
        /** A shortcut like `mod+s` or `mod+shift+q`, in the notation of the person's system. It only shows until IRO-25. */
        shortcut?: string | undefined;
        /** Stops the row from running. It stays focusable, as the ARIA menu pattern says. */
        disabled?: boolean;
    };

export type MenuRowProps = ActionProps;

/** One row of a Menu or ContextMenu. An action row runs its `onClick` and closes the menu. */
export default function MenuRow({
    children,
    icon,
    tone = 'neutral',
    shortcut,
    disabled = false,
    closeOnClick = true,
    className,
    ...props
}: MenuRowProps) {
    return (
        <BaseMenu.Item
            {...props}
            disabled={disabled}
            closeOnClick={closeOnClick}
            className={clsx('menu-row', className)}
            data-kind="action"
            data-tone={tone}
        >
            <MenuRowContent icon={icon} shortcut={shortcut}>
                {children}
            </MenuRowContent>
        </BaseMenu.Item>
    );
}
