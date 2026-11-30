import type { ReactElement, ReactNode } from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import type { FloatingProps } from '../../helpers/floating';
import MenuPopup, {
    COLLISION_PADDING,
    MENU_GAP,
    type MenuPopupProps,
    type SubmenuMode,
} from './MenuPopup';

export type MenuProps = Omit<
    MenuPopupProps,
    'children' | 'submenus' | 'backLabel' | 'submenu' | 'back'
> &
    FloatingProps & {
        /** The element that the menu wraps and that opens it, like a Button. */
        children: ReactElement;
        /** The rows: MenuRow, MenuGroup and Separator. */
        content?: ReactNode;
        /** Whether the menu is open, for a menu that the parent controls. */
        open?: boolean | undefined;
        /** Whether the menu is open at first. */
        defaultOpen?: boolean;
        /** Called when the menu opens or closes. */
        onOpenChange?: ((open: boolean) => void) | undefined;
        /** Where submenus open, for every level: beside their row, over their parent level, or beside when there is room. */
        submenus?: SubmenuMode;
        /** What a screen reader says first on a Back row, before the label of the row that opened the level. */
        backLabel?: string;
    };

/**
 * A list of actions that the element it wraps opens, on Base UI's `Menu`. Base UI does the keys, focus and typeahead,
 * and Escape closes the menu and gives focus back to the element.
 */
export default function Menu({
    children,
    content,
    open,
    defaultOpen = false,
    onOpenChange,
    side = 'bottom',
    align = 'start',
    gap = MENU_GAP,
    showArrow = false,
    submenus = 'auto',
    backLabel = 'Back',
    ...props
}: MenuProps) {
    return (
        <BaseMenu.Root
            open={open}
            defaultOpen={defaultOpen}
            onOpenChange={(next) => onOpenChange?.(next)}
        >
            <BaseMenu.Trigger render={children} />
            <BaseMenu.Portal>
                <BaseMenu.Positioner
                    className="menu-positioner"
                    side={side}
                    align={align}
                    sideOffset={gap}
                    collisionPadding={COLLISION_PADDING}
                >
                    <MenuPopup
                        {...props}
                        submenus={submenus}
                        backLabel={backLabel}
                        showArrow={showArrow}
                    >
                        {content}
                    </MenuPopup>
                </BaseMenu.Positioner>
            </BaseMenu.Portal>
        </BaseMenu.Root>
    );
}
