import { useRef, type ReactElement } from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import { returnFocus, type FloatingProps } from '../../helpers/floating';
import MenuPopup, {
    COLLISION_PADDING,
    MENU_GAP,
    type MenuPopupProps,
    type SubmenuMode,
} from './MenuPopup';

export type MenuProps = Omit<
    MenuPopupProps,
    'submenus' | 'backLabel' | 'submenu' | 'back'
> &
    FloatingProps & {
        /** The element that opens the menu, like a Button. */
        trigger: ReactElement;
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
 * A list of actions that its trigger opens, on Base UI's `Menu`. Base UI does the keys, focus and typeahead, and
 * Escape closes the menu and gives focus back to the trigger.
 */
export default function Menu({
    trigger,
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
    const triggerRef = useRef<HTMLButtonElement>(null);

    return (
        <BaseMenu.Root
            open={open}
            defaultOpen={defaultOpen}
            onOpenChange={(next) => onOpenChange?.(next)}
        >
            <BaseMenu.Trigger ref={triggerRef} render={trigger} />
            <BaseMenu.Portal>
                <BaseMenu.Positioner
                    className="menu-positioner"
                    side={side}
                    align={align}
                    sideOffset={gap}
                    collisionPadding={COLLISION_PADDING}
                >
                    <MenuPopup
                        finalFocus={returnFocus(triggerRef)}
                        {...props}
                        submenus={submenus}
                        backLabel={backLabel}
                        showArrow={showArrow}
                    />
                </BaseMenu.Positioner>
            </BaseMenu.Portal>
        </BaseMenu.Root>
    );
}
