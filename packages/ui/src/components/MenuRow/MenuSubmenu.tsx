import { useState, type ReactNode } from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import clsx from 'clsx';
import { ChevronRight } from '@return-spotify-lyrics/icons';
import MenuPopup, {
    COLLISION_PADDING,
    MENU_GAP,
    useMenuLevel,
} from '../Menu/MenuPopup';
import MenuRowContent, { type SharedRowProps } from './MenuRowContent';

export type MenuSubmenuProps = SharedRowProps &
    Omit<
        BaseMenu.SubmenuTrigger.Props,
        'className' | 'style' | 'children' | 'render' | 'content'
    > & {
        /** The rows of the level that the row opens. They can open levels of their own. */
        content: Exclude<ReactNode, undefined>;
        /** Stops the row from opening its level. It stays focusable, as the ARIA menu pattern says. */
        disabled?: boolean;
        /** A submenu row has no shortcut, because its keys open the level. */
        shortcut?: never;
        /** A submenu row never closes the menu, because it opens a level. */
        closeOnClick?: never;
    };

/** A row that opens a level of rows, beside it or over its own level, as the menu's `submenus` mode says. */
export default function MenuSubmenu({
    content,
    children,
    icon,
    tone = 'neutral',
    disabled = false,
    className,
    ...props
}: MenuSubmenuProps) {
    const level = useMenuLevel();
    const [side, setSide] = useState<'inline-start' | 'inline-end'>(
        'inline-end'
    );

    // A level opens on the side that its parent level went to, so a deep level never covers its grandparent.
    const followParent = (open: boolean) => {
        if (!open) return;
        const parentSide = level.popup.current?.getAttribute('data-side');
        setSide(parentSide === 'inline-start' ? 'inline-start' : 'inline-end');
    };

    return (
        <BaseMenu.SubmenuRoot onOpenChange={followParent}>
            <BaseMenu.SubmenuTrigger
                {...props}
                disabled={disabled}
                openOnHover={level.mode === 'beside'}
                className={clsx('menu-row', className)}
                data-kind="submenu"
                data-tone={tone}
            >
                <MenuRowContent
                    icon={icon}
                    end={<ChevronRight aria-hidden data-part="chevron" />}
                >
                    {children}
                </MenuRowContent>
            </BaseMenu.SubmenuTrigger>
            <BaseMenu.Portal>
                <BaseMenu.Positioner
                    className="menu-positioner"
                    side={side}
                    align="start"
                    sideOffset={MENU_GAP}
                    // The popup has 4 px of padding, so its first row lines up with the row that opened it.
                    alignOffset={-4}
                    collisionPadding={COLLISION_PADDING}
                >
                    <MenuPopup
                        data-submenu="beside"
                        submenus={level.submenus}
                        backLabel={level.backLabel}
                    >
                        {content}
                    </MenuPopup>
                </BaseMenu.Positioner>
            </BaseMenu.Portal>
        </BaseMenu.SubmenuRoot>
    );
}
