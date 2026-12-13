import { Menu as BaseMenu } from '@base-ui/react/menu';
import clsx from 'clsx';
import MenuRowContent, { type SharedRowProps } from './MenuRowContent';

export type ActionRowProps = SharedRowProps &
    Omit<
        BaseMenu.Item.Props,
        'className' | 'style' | 'children' | 'render' | 'closeOnClick'
    > & {
        /** A shortcut like `mod+s` or `mod+shift+q`, in the notation of the person's system. The row shows it, but the keys don't run the action. */
        shortcut?: string | undefined;
        /** Stops the row from running. It stays focusable, as the ARIA menu pattern says. */
        disabled?: boolean;
    };

/** A row that runs its `onClick` and closes the menu. */
export default function ActionRow({
    children,
    icon,
    tone = 'neutral',
    shortcut,
    disabled = false,
    closeOnClick = true,
    className,
    ...props
}: ActionRowProps) {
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
