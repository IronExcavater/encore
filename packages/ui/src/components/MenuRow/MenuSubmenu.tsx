import { useState, type ReactNode } from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import clsx from 'clsx';
import { ChevronRight } from '@encore/icons';
import { COLLISION_PADDING, POSITION_METHOD } from '../../helpers/floating';
import MenuPopup, {
    MENU_GAP,
    MENU_PADDING,
    useMenuLevel,
    type InlineSide,
    type MenuLevel,
} from '../Menu/MenuPopup';
import MenuRowContent, { type SharedRowProps } from './MenuRowContent';

// A drill-down level sits over its parent, and an auto level has measured room, so neither flips.
const NO_FLIP = { side: 'none' } as const;

type Placement = { isDrillDown: boolean; side: InlineSide; canFlip: boolean };

const CLOSED: Placement = {
    isDrillDown: false,
    side: 'inline-end',
    canFlip: true,
};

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
    const [open, setOpen] = useState(false);
    const [placement, setPlacement] = useState<Placement>(CLOSED);
    // An open level keeps its placement when the window changes size, so it never jumps over its parent.
    const isDrillDown = open
        ? placement.isDrillDown
        : level.mode === 'drill-down';

    const changeOpen = (next: boolean) => {
        const nextPlacement = next ? findPlacement(level) : placement;
        setOpen(next);
        setPlacement(nextPlacement);
        if (nextPlacement.isDrillDown) level.setCovered(next);
    };

    return (
        <BaseMenu.SubmenuRoot open={open} onOpenChange={changeOpen}>
            <BaseMenu.SubmenuTrigger
                {...props}
                disabled={disabled}
                // A drill-down level would cover the row under the pointer, so only a click or a key opens it.
                openOnHover={!isDrillDown}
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
                    positionMethod={POSITION_METHOD}
                    className="menu-positioner"
                    anchor={isDrillDown ? level.popup : undefined}
                    side={placement.side}
                    align="start"
                    // The anchor is a row inside the padding, so a beside level reaches past it to the popup edge.
                    sideOffset={
                        isDrillDown ? coverParent : MENU_GAP + MENU_PADDING
                    }
                    alignOffset={isDrillDown ? 0 : -MENU_PADDING}
                    collisionAvoidance={placement.canFlip ? undefined : NO_FLIP}
                    collisionPadding={COLLISION_PADDING}
                >
                    <MenuPopup
                        submenu={isDrillDown ? 'drill-down' : 'beside'}
                        submenus={level.submenus}
                        size={level.size}
                        backLabel={level.backLabel}
                        back={
                            isDrillDown
                                ? {
                                      label: children,
                                      onBack: () => changeOpen(false),
                                  }
                                : undefined
                        }
                    >
                        {content}
                    </MenuPopup>
                </BaseMenu.Positioner>
            </BaseMenu.Portal>
        </BaseMenu.SubmenuRoot>
    );
}

// A drill-down level starts at the start edge of its parent level, so it covers the parent across.
function coverParent({ anchor }: { anchor: { width: number } }): number {
    return -anchor.width;
}

// The placement of a level comes from its parent level when it opens.
function findPlacement(level: MenuLevel): Placement {
    if (level.mode === 'drill-down') {
        return { isDrillDown: true, side: 'inline-end', canFlip: false };
    }
    // Auto mode measured the room, so the level shrinks to fit there and never flips back over its parent.
    if (level.room !== null) {
        return { isDrillDown: false, side: level.room, canFlip: false };
    }
    // A level opens on the side that its parent level went to, so a deep level never covers its grandparent.
    const parentSide = level.popup.current?.getAttribute('data-side');
    const side = parentSide === 'inline-start' ? 'inline-start' : 'inline-end';
    return { isDrillDown: false, side, canFlip: true };
}
