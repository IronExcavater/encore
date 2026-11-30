import type { ReactElement, ReactNode } from 'react';
import { ContextMenu as BaseContextMenu } from '@base-ui/react/context-menu';
import MenuPopup, {
    COLLISION_PADDING,
    type MenuPopupProps,
    type SubmenuMode,
} from '../Menu/MenuPopup';

export type ContextMenuProps = Omit<
    MenuPopupProps,
    'children' | 'submenus' | 'backLabel' | 'showArrow' | 'submenu' | 'back'
> & {
    /** The area that the menu belongs to, like a track row. It must take a ref and spread its props. */
    children: ReactElement;
    /** The rows: MenuRow, MenuGroup and Separator. */
    content?: ReactNode;
    /** Whether the menu is open, for a menu that the parent controls. */
    open?: boolean | undefined;
    /** Whether the menu is open at first. */
    defaultOpen?: boolean;
    /** Called when the menu opens or closes. */
    onOpenChange?: ((open: boolean) => void) | undefined;
    /** Stops a right click or a long press from opening the menu, so the browser's own menu shows. */
    disabled?: boolean;
    /** Where submenus open, for every level: beside their row, over their parent level, or beside when there is room. */
    submenus?: SubmenuMode;
    /** What a screen reader says first on a Back row, before the label of the row that opened the level. */
    backLabel?: string;
};

/**
 * A menu that opens at the pointer on a right click or a long press on the area that it wraps, on Base UI's
 * `ContextMenu`. A context menu must never be the only way to its actions, so give the area a visible control, like a
 * More button with a Menu, that has the same rows.
 */
export default function ContextMenu({
    children,
    content,
    open,
    defaultOpen = false,
    onOpenChange,
    disabled = false,
    submenus = 'auto',
    backLabel = 'Back',
    ...props
}: ContextMenuProps) {
    return (
        <BaseContextMenu.Root
            open={open}
            defaultOpen={defaultOpen}
            onOpenChange={(next) => onOpenChange?.(next)}
            disabled={disabled}
        >
            <BaseContextMenu.Trigger render={children} />
            <BaseContextMenu.Portal>
                <BaseContextMenu.Positioner
                    className="menu-positioner"
                    collisionPadding={COLLISION_PADDING}
                >
                    <MenuPopup
                        {...props}
                        submenus={submenus}
                        backLabel={backLabel}
                    >
                        {content}
                    </MenuPopup>
                </BaseContextMenu.Positioner>
            </BaseContextMenu.Portal>
        </BaseContextMenu.Root>
    );
}
