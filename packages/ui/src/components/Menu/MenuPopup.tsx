import {
    createContext,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent,
    type ReactNode,
    type RefObject,
} from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import clsx from 'clsx';
import { ChevronLeft } from '@encore/icons';
import {
    COLLISION_PADDING,
    fitsBeside,
    returnFocus,
} from '../../helpers/floating';
import { findNeighbour, type Side } from '../../helpers/geometry';
import MenuRowContent from '../MenuRow/MenuRowContent';
import ScrollArea from '../ScrollArea/ScrollArea';

/** The space between a trigger and its menu, and between a level and a submenu beside it, in pixels. */
export const MENU_GAP = 4;
/** The padding of a menu level in pixels, the same as in menu.css. */
export const MENU_PADDING = 4;

/** Where submenus open: beside their row, over their parent level, or beside when there is room. */
export type SubmenuMode = 'auto' | 'beside' | 'drill-down';

/** The height, space and text size of the rows. */
export type MenuSize = 'small' | 'medium' | 'large';

export type MenuPopupProps = Omit<
    BaseMenu.Popup.Props,
    'className' | 'style' | 'children' | 'render'
> & {
    /** The rows: MenuRow, MenuGroup and Separator. */
    children?: ReactNode;
    /** Where the submenus of this level's rows open. */
    submenus: SubmenuMode;
    /** The size of the rows, for every level. */
    size: MenuSize;
    /** What a screen reader says first on a Back row. */
    backLabel: string;
    /** Shows an arrow that points at the trigger. */
    showArrow?: boolean;
    /** How this level sits next to its parent level, for a submenu. */
    submenu?: 'beside' | 'drill-down' | undefined;
    /** The Back row of a drill-down level: the label of the row that opened it, and how to close the level. */
    back?: { label: ReactNode; onBack: () => void } | undefined;
    /** The button that opened a top level, which gets focus back when the menu closes. */
    triggerRef?: RefObject<HTMLElement | null> | undefined;
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

/** A side of a level that a submenu can open on. */
export type InlineSide = 'inline-start' | 'inline-end';

export type MenuLevel = {
    /** Where the submenus of this level open now. */
    mode: 'beside' | 'drill-down';
    submenus: SubmenuMode;
    size: MenuSize;
    /** In auto mode, the side with room for a submenu beside this level. */
    room: InlineSide | null;
    backLabel: string;
    /** The popup of this level, which a drill-down submenu covers. */
    popup: RefObject<HTMLDivElement | null>;
    /** Marks this level as covered while a drill-down submenu shows over it. */
    setCovered: (covered: boolean) => void;
    /** Whether a drill-down submenu covers this level now, also before the next render. */
    isCovered: RefObject<boolean>;
};

const MenuLevelContext = createContext<MenuLevel | null>(null);

/** The level of the menu that a row is in. Throws outside a Menu. */
export function useMenuLevel(): MenuLevel {
    const level = useContext(MenuLevelContext);
    if (level === null) {
        throw new Error(
            'useMenuLevel needs a MenuPopup: put the MenuRow inside a Menu'
        );
    }
    return level;
}

/** One level of a menu, on Base UI's `Menu.Popup`. Its rows read the level to open their submenus. */
export default function MenuPopup({
    children,
    submenus,
    size,
    backLabel,
    showArrow = false,
    submenu,
    back,
    triggerRef,
    className,
    ...props
}: MenuPopupProps) {
    const popup = useRef<HTMLDivElement>(null);
    const parent = useContext(MenuLevelContext);
    const [covered, setCoveredState] = useState(false);
    const isCovered = useRef(false);
    // Where a pointer last pressed in a drill-down level, so its parent can highlight the row there.
    const pressedAt = useRef<{ x: number; y: number } | null>(null);
    const [measuredRoom, setMeasuredRoom] = useState<InlineSide | null>(
        'inline-end'
    );
    // A drill-down level has little room, so its own submenus drill down too.
    const isAuto = submenus === 'auto' && submenu !== 'drill-down';
    const room = isAuto ? measuredRoom : null;
    const isDrillDown =
        submenus === 'drill-down' || (submenus === 'auto' && room === null);
    const mode: MenuLevel['mode'] = isDrillDown ? 'drill-down' : 'beside';

    // A drill-down level hides the row that opened it, so focus moves into the level after a click.
    useEffect(() => {
        const element = popup.current;
        const under = parent?.popup.current;
        if (submenu !== 'drill-down' || !element || !under) return;
        if (!element.contains(document.activeElement)) element.focus();
        // A late press can focus the fading level under this one, and that focus goes when the level hides.
        const pull = () => {
            if (parent.isCovered.current) element.focus();
        };
        under.addEventListener('focusin', pull);
        return () => under.removeEventListener('focusin', pull);
    }, [submenu, parent]);

    useLayoutEffect(() => {
        const element = popup.current;
        if (!isAuto || !element) return;
        // The positioner has no scale, so it measures the popup without its open motion.
        const box = element.parentElement ?? element;
        const measure = () => setMeasuredRoom(findRoom(element, box, submenu));
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(box);
        observer.observe(document.documentElement);
        return () => observer.disconnect();
    }, [isAuto, submenu]);
    // The rows read the level from context, so a stable value keeps them from a render on each parent render.
    const level = useMemo(() => {
        // The ref changes with the state, so a focus move in the same event reads the new value.
        const setCovered = (next: boolean) => {
            isCovered.current = next;
            setCoveredState(next);
        };
        return {
            mode,
            submenus,
            size,
            room,
            backLabel,
            popup,
            setCovered,
            isCovered,
        };
    }, [mode, submenus, size, room, backLabel]);

    return (
        <BaseMenu.Popup
            finalFocus={
                triggerRef
                    ? returnFocus(triggerRef, popup)
                    : () => findRowAt(parent?.popup.current, pressedAt.current)
            }
            {...props}
            onPointerDown={(event) => {
                props.onPointerDown?.(event);
                pressedAt.current = { x: event.clientX, y: event.clientY };
            }}
            onKeyDown={(event) => {
                props.onKeyDown?.(event);
                pressedAt.current = null;
                if (moveInline(event)) event.preventBaseUIHandler();
            }}
            ref={popup}
            className={clsx('menu', className)}
            data-submenu={submenu}
            data-size={size}
            data-covered={covered || undefined}
        >
            {showArrow && <BaseMenu.Arrow data-part="arrow" />}
            {/* The rows take focus themselves, so the area isn't a tab stop, and its bar shows only while they scroll. */}
            <ScrollArea focusable={false} visibility="scroll" data-part="rows">
                {back !== undefined && (
                    <BaseMenu.Item
                        className="menu-row"
                        data-kind="back"
                        closeOnClick={false}
                        onClick={back.onBack}
                    >
                        <MenuRowContent icon={<ChevronLeft />}>
                            <span className="sr-only">{backLabel + ', '}</span>
                            {back.label}
                        </MenuRowContent>
                    </BaseMenu.Item>
                )}
                <MenuLevelContext value={level}>{children}</MenuLevelContext>
            </ScrollArea>
        </BaseMenu.Popup>
    );
}

// A level beside its parent can only go on the same way, or it covers the levels behind it.
function findRoom(
    element: HTMLElement,
    box: Element,
    submenu: MenuPopupProps['submenu']
): InlineSide | null {
    const rect = box.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const side =
        submenu === 'beside' ? element.getAttribute('data-side') : null;
    const fits = (towards: 'left' | 'right') =>
        fitsBeside(rect, width, MENU_GAP, COLLISION_PADDING, towards);
    // The app reads left to right, so the inline end is the right side.
    if (side !== 'inline-start' && fits('right')) return 'inline-end';
    if (side !== 'inline-end' && fits('left')) return 'inline-start';
    return null;
}

// A level that a pointer closes gives focus to the parent row under the pointer, so the highlight follows the pointer.
function findRowAt(
    parent: HTMLElement | null | undefined,
    point: { x: number; y: number } | null
): HTMLElement | true {
    if (!parent || !point) return true;
    const rows = parent.querySelectorAll<HTMLElement>('[role^="menuitem"]');
    const row = Array.from(rows).find((element) => {
        const box = element.getBoundingClientRect();
        return (
            point.x >= box.left &&
            point.x < box.right &&
            point.y >= box.top &&
            point.y < box.bottom
        );
    });
    return row ?? parent;
}

const ARROW_SIDES: Partial<Record<string, Side>> = {
    ArrowUp: 'top',
    ArrowDown: 'bottom',
    ArrowLeft: 'left',
    ArrowRight: 'right',
};

/**
 * Moves focus by place in a level with rows side by side, like a MenuActions strip. Returns whether it moved, so
 * Base UI keeps its own keys, like → to open a level, where no row is that way.
 */
function moveInline(event: KeyboardEvent<HTMLDivElement>): boolean {
    const side = ARROW_SIDES[event.key];
    const level = event.currentTarget;
    const from = event.target;
    if (!side || !(from instanceof HTMLElement)) return false;
    // A key in a submenu reaches its parent level too, because React events go through portals.
    if (!level.contains(from) || !level.querySelector('[data-inline]')) {
        return false;
    }
    // Across, the keys move only inside one line of rows, so ← and → still close and open levels.
    const isAcross = side === 'left' || side === 'right';
    const scope = isAcross ? from.closest('[data-inline]') : level;
    if (!scope || !level.contains(scope)) return false;
    const rows = Array.from(
        scope.querySelectorAll<HTMLElement>('[role^="menuitem"]')
    ).filter((row) => row !== from && row.checkVisibility());
    const index = findNeighbour(
        from.getBoundingClientRect(),
        rows.map((row) => row.getBoundingClientRect()),
        side
    );
    const next = rows[index];
    if (!next) return false;
    event.preventDefault();
    // A key moved the focus, so it shows as keyboard focus; Firefox doesn't infer that for a focus() call.
    next.focus({ focusVisible: true });
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return true;
}
