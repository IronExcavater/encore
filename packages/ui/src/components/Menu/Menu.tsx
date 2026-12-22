import { useRef, useState, type ReactElement } from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import { useRender } from '@base-ui/react/use-render';

import {
    COLLISION_PADDING,
    POSITION_METHOD,
    type FloatingProps,
} from '../../helpers/floating';
import useSteadyAnchor from '../../hooks/useSteadyAnchor';
import MenuPopup, {
    MENU_GAP,
    type MenuPopupProps,
    type MenuSize,
    type SubmenuMode,
} from './MenuPopup';
import useContextMenu from './useContextMenu';

type SharedProps = Omit<
    MenuPopupProps,
    | 'submenus'
    | 'size'
    | 'backLabel'
    | 'showArrow'
    | 'submenu'
    | 'back'
    | 'triggerRef'
> & {
    /** The element that opens the menu: a control like a Button, or for a context menu, an area like a track row. */
    trigger: ReactElement;
    /** Whether the menu is open, for a menu that the parent controls. */
    open?: boolean | undefined;
    /** Whether the menu is open at first. */
    defaultOpen?: boolean;
    /** Called when the menu opens or closes. */
    onOpenChange?: ((open: boolean) => void) | undefined;
    /** Stops the trigger from opening the menu. A right click then shows the browser's own menu. */
    disabled?: boolean;
    /** Where submenus open, for every level: beside their row, over their parent level, or beside when there is room. */
    submenus?: SubmenuMode;
    /** The height, space and text size of the rows, for every level. */
    size?: MenuSize;
    /** What a screen reader says first on a Back row, before the label of the row that opened the level. */
    backLabel?: string;
};

type ClickProps = FloatingProps & {
    /** What opens the menu: a click on the trigger, or a right click or a long press on the trigger area. */
    openOn?: 'click';
};

// A menu at the pointer has no trigger to sit beside, so it takes no floating props.
type ContextMenuProps = {
    openOn: 'contextmenu';
    side?: never;
    align?: never;
    gap?: never;
    showArrow?: never;
    steadyAnchor?: never;
};

export type MenuProps = SharedProps & (ClickProps | ContextMenuProps);

/**
 * A list of actions on Base UI's `Menu`. A click on the trigger opens it beside the trigger, or with
 * `openOn="contextmenu"`, a right click or a long press opens it at the pointer. Base UI does the keys, focus and
 * typeahead. A context menu must never be the only way to its actions, so give its area a visible control, like a
 * More button, that opens the same rows.
 */
export default function Menu({
    trigger,
    open,
    defaultOpen = false,
    onOpenChange,
    disabled = false,
    openOn = 'click',
    side = 'bottom',
    align = 'start',
    gap = MENU_GAP,
    showArrow = false,
    steadyAnchor = false,
    submenus = 'auto',
    size = 'medium',
    backLabel = 'Back',
    ...props
}: MenuProps) {
    const triggerRef = useRef<HTMLButtonElement>(null);
    const {
        anchor,
        changeOpen: moveAnchor,
        forget,
    } = useSteadyAnchor(triggerRef, steadyAnchor);
    // A context menu has no Base UI trigger, so the menu keeps its own open state for the area to set.
    const [ownOpen, setOwnOpen] = useState(defaultOpen);
    const changeOpen = (next: boolean) => {
        setOwnOpen(next);
        onOpenChange?.(next);
    };
    const pointer = useContextMenu(disabled, () => changeOpen(true));
    const area = useRender({ render: trigger, props: pointer.areaProps });
    const popup = (
        <MenuPopup
            {...props}
            // An area that opens a context menu takes no focus, so Base UI gives focus back as it does by default.
            triggerRef={openOn === 'click' ? triggerRef : undefined}
            submenus={submenus}
            size={size}
            backLabel={backLabel}
            showArrow={showArrow}
        />
    );

    if (openOn === 'contextmenu') {
        return (
            <>
                {area}
                {/* Base UI's own context menu is always modal, so a plain menu at the pointer keeps the page live. */}
                <BaseMenu.Root
                    open={open ?? ownOpen}
                    onOpenChange={changeOpen}
                    disabled={disabled}
                    modal={false}
                >
                    <BaseMenu.Portal>
                        <BaseMenu.Positioner
                            positionMethod={POSITION_METHOD}
                            className="menu-positioner"
                            anchor={pointer.anchor}
                            side="bottom"
                            align="start"
                            collisionPadding={COLLISION_PADDING}
                        >
                            {popup}
                        </BaseMenu.Positioner>
                    </BaseMenu.Portal>
                </BaseMenu.Root>
            </>
        );
    }

    return (
        <BaseMenu.Root
            open={open}
            defaultOpen={defaultOpen}
            disabled={disabled}
            onOpenChange={(next) => {
                // A closing popup keeps its place, so a trigger that moves doesn't make it jump as it fades.
                moveAnchor(next);
                onOpenChange?.(next);
            }}
            // The page stays live around an open menu, so one click on another control closes the menu and acts.
            modal={false}
            onOpenChangeComplete={(next) => {
                if (!next) forget();
            }}
        >
            <BaseMenu.Trigger ref={triggerRef} render={trigger} />
            <BaseMenu.Portal>
                <BaseMenu.Positioner
                    positionMethod={POSITION_METHOD}
                    className="menu-positioner"
                    anchor={anchor}
                    side={side}
                    align={align}
                    sideOffset={gap}
                    collisionPadding={COLLISION_PADDING}
                >
                    {popup}
                </BaseMenu.Positioner>
            </BaseMenu.Portal>
        </BaseMenu.Root>
    );
}
