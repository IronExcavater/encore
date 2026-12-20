import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type MouseEvent,
    type TouchEvent,
} from 'react';

// The same press and move limits as Base UI's context menu, so a long press feels the same.
const LONG_PRESS = 500;
const MOVE_LIMIT = 10;

type Point = { x: number; y: number; size: number };

type ContextMenuArea = {
    /** A point for the menu's positioner to sit at: the pointer, or a small box around a finger. */
    anchor: { getBoundingClientRect: () => DOMRect };
    /** The handlers that open the menu, for the area that a person right clicks or long presses. */
    areaProps: {
        onContextMenu: (event: MouseEvent) => void;
        onTouchStart: (event: TouchEvent) => void;
        onTouchMove: (event: TouchEvent) => void;
        onTouchEnd: () => void;
        onTouchCancel: () => void;
    };
};

/**
 * Opens a menu at the pointer on a right click, or at a finger on a long press. Base UI's own context menu is always
 * modal, so a Menu builds its context menu on a plain menu with this hook.
 */
export default function useContextMenu(
    disabled: boolean,
    open: () => void
): ContextMenuArea {
    const [point, setPoint] = useState<Point>({ x: 0, y: 0, size: 0 });
    const press = useRef<{ x: number; y: number; timer: number } | null>(null);

    const cancel = () => {
        if (press.current) window.clearTimeout(press.current.timer);
        press.current = null;
    };
    useEffect(() => cancel, []);

    const openAt = (next: Point) => {
        setPoint(next);
        open();
    };

    const anchor = useMemo(
        () => ({
            getBoundingClientRect: () =>
                DOMRect.fromRect({
                    x: point.x,
                    y: point.y,
                    width: point.size,
                    height: point.size,
                }),
        }),
        [point]
    );

    return {
        anchor,
        areaProps: {
            onContextMenu: (event) => {
                // A disabled menu leaves the right click to the browser, so its own menu shows.
                if (disabled) return;
                event.preventDefault();
                // An area inside another area opens only its own menu.
                event.stopPropagation();
                cancel();
                openAt({ x: event.clientX, y: event.clientY, size: 0 });
            },
            onTouchStart: (event) => {
                cancel();
                const touch = event.touches[0];
                if (disabled || event.touches.length !== 1 || !touch) return;
                const { clientX: x, clientY: y } = touch;
                const timer = window.setTimeout(() => {
                    press.current = null;
                    openAt({ x, y, size: 10 });
                }, LONG_PRESS);
                press.current = { x, y, timer };
            },
            onTouchMove: (event) => {
                const start = press.current;
                const touch = event.touches[0];
                if (!start) return;
                const moved =
                    !touch ||
                    event.touches.length !== 1 ||
                    Math.abs(touch.clientX - start.x) > MOVE_LIMIT ||
                    Math.abs(touch.clientY - start.y) > MOVE_LIMIT;
                if (moved) cancel();
            },
            onTouchEnd: cancel,
            onTouchCancel: cancel,
        },
    };
}
