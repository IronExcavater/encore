import {
    createContext,
    useContext,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
    type ReactNode,
    type RefObject,
} from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import clsx from 'clsx';

/** The space between a trigger and its menu, and between a level and a submenu beside it, in pixels. */
export const MENU_GAP = 4;
/** The space that a menu keeps from the edges of the window, in pixels. */
export const COLLISION_PADDING = 8;

/** Where submenus open: beside their row, over their parent level, or beside when there is room. */
export type SubmenuMode = 'auto' | 'beside' | 'drill-down';

export type MenuPopupProps = Omit<
    BaseMenu.Popup.Props,
    'className' | 'style' | 'children' | 'render' | 'content'
> & {
    children: ReactNode;
    /** Where the submenus of this level's rows open. */
    submenus: SubmenuMode;
    /** What a screen reader says first on a Back row. */
    backLabel: string;
    /** Shows an arrow that points at the trigger. */
    showArrow?: boolean;
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

type MenuLevel = {
    /** Where the submenus of this level open now. */
    mode: 'beside' | 'drill-down';
    submenus: SubmenuMode;
    backLabel: string;
    /** The popup of this level, which a drill-down submenu covers. */
    popup: RefObject<HTMLDivElement | null>;
    /** Marks this level as covered while a drill-down submenu shows over it. */
    setCovered: (covered: boolean) => void;
};

const MenuLevelContext = createContext<MenuLevel | null>(null);

/** The level of the menu that a row is in. Throws outside a Menu or ContextMenu. */
export function useMenuLevel(): MenuLevel {
    const level = useContext(MenuLevelContext);
    if (level === null) {
        throw new Error(
            'useMenuLevel needs a MenuPopup: put the MenuRow inside a Menu or ContextMenu'
        );
    }
    return level;
}

/** One level of a menu, on Base UI's `Menu.Popup`. Its rows read the level to open their submenus. */
export default function MenuPopup({
    children,
    submenus,
    backLabel,
    showArrow = false,
    className,
    ...props
}: MenuPopupProps) {
    const popup = useRef<HTMLDivElement>(null);
    const [covered, setCovered] = useState(false);
    const mode: MenuLevel['mode'] =
        submenus === 'drill-down' ? 'drill-down' : 'beside';
    // The rows read the level from context, so a stable value keeps them from a render on each parent render.
    const level = useMemo(
        () => ({ mode, submenus, backLabel, popup, setCovered }),
        [mode, submenus, backLabel]
    );

    return (
        <BaseMenu.Popup
            {...props}
            ref={popup}
            className={clsx('menu', className)}
            data-covered={covered || undefined}
        >
            {showArrow && <BaseMenu.Arrow data-part="arrow" />}
            <MenuLevelContext value={level}>{children}</MenuLevelContext>
        </BaseMenu.Popup>
    );
}
