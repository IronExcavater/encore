import { Menu as BaseMenu } from '@base-ui/react/menu';
import clsx from 'clsx';
import Link from '../Link/Link';
import MenuRowContent, { type SharedRowProps } from './MenuRowContent';

export type LinkRowProps = SharedRowProps &
    Omit<
        BaseMenu.LinkItem.Props,
        'className' | 'style' | 'children' | 'render' | 'closeOnClick'
    > & {
        /** A route in the app, like `/album/1`, which goes through the TextProvider's router, or a web address. */
        href: string;
        /** What a screen reader adds to a web address, which opens in a new tab. */
        externalLabel?: string;
        /** A shortcut like `mod+s` or `mod+shift+q`, in the notation of the person's system. The row shows it, but the keys don't run the action. */
        shortcut?: string | undefined;
        /** A link can't be disabled, the same as a link Button. */
        disabled?: never;
    };

/** A row that follows a link through our Link, and closes the menu. */
export default function LinkRow({
    href,
    children,
    icon,
    tone = 'neutral',
    shortcut,
    externalLabel = 'opens in a new tab',
    closeOnClick = true,
    className,
    ...props
}: LinkRowProps) {
    return (
        <BaseMenu.LinkItem
            {...props}
            closeOnClick={closeOnClick}
            className={clsx('menu-row', className)}
            data-kind="link"
            data-tone={tone}
            render={
                <Link href={href} icon={icon} externalLabel={externalLabel} />
            }
        >
            <MenuRowContent shortcut={shortcut}>{children}</MenuRowContent>
        </BaseMenu.LinkItem>
    );
}
