import type { RefObject } from 'react';

import type { Side } from './geometry';

/** The space that a popup keeps from the edges of the window, in pixels. */
export const COLLISION_PADDING = 8;

/** How a popup is placed. A fixed box adds no scroll area, so a popup that slides in past an edge shows no scroll bar. */
export const POSITION_METHOD = 'fixed';

/** Where a popup sits next to the element that opens it. Popover, Tooltip and the menus share these props. */
export type FloatingProps = {
    /** The side of the trigger that the popup sits on. It moves to the other side when there is no room. */
    side?: Side;
    /** How the popup lines up along that side of the trigger. */
    align?: 'start' | 'center' | 'end';
    /** The space between the trigger and the popup, in pixels. */
    gap?: number;
    /** Shows an arrow that points at the trigger. */
    showArrow?: boolean;
    /**
     * Keeps the popup where it opened when the trigger changes size, like on hover. A scroll or a resize still moves it.
     * A Popover keeps its place by default, and a Menu or a Tooltip follows its trigger.
     */
    steadyAnchor?: boolean;
};

/**
 * The `finalFocus` of a popup that a trigger opens. After a pointer closes the popup, focus goes back to the trigger
 * with no focus ring, so a tooltip on it stays shut. A press on another control keeps focus on that control.
 */
export function returnFocus(
    trigger: RefObject<HTMLElement | null>,
    popup: RefObject<HTMLElement | null>
): (closeType: string) => boolean {
    return (closeType) => {
        const target = trigger.current;
        if (closeType === 'keyboard' || !target) return true;
        const active = target.ownerDocument.activeElement;
        const movedAway =
            active !== target.ownerDocument.body &&
            !popup.current?.contains(active);
        if (!movedAway) {
            target.focus({ focusVisible: false, preventScroll: true });
        }
        return false;
    };
}

/** Whether a popup of the same width fits beside this one, inside the viewport padding, on `side` or on either side. */
export function fitsBeside(
    popup: { left: number; right: number; width: number },
    viewportWidth: number,
    gap: number,
    padding: number,
    side: 'either' | 'left' | 'right' = 'either'
): boolean {
    const needed = popup.width + gap;
    const fitsRight = viewportWidth - popup.right - padding >= needed;
    const fitsLeft = popup.left - padding >= needed;
    if (side === 'right') return fitsRight;
    if (side === 'left') return fitsLeft;
    return fitsRight || fitsLeft;
}

/** An anchor that keeps the first place it reads, so a trigger that grows on hover doesn't move its popup. */
export type SteadyAnchor<Rect> = {
    getBoundingClientRect: () => Rect;
    /** A close keeps the last place, so the popup fades out where it was. An open reads the trigger again. */
    changeOpen: (open: boolean) => void;
    /** Makes the next read take the trigger's place again, like after a scroll, and ends a hold. */
    forget: () => void;
};

/** Makes an anchor that reads the trigger's place with `read`. While `follows` is true, each read takes the place again. */
export function createSteadyAnchor<Rect>(
    read: () => Rect,
    follows: () => boolean = () => false
): SteadyAnchor<Rect> {
    let rect: Rect | undefined;
    let held = false;
    const forget = () => {
        rect = undefined;
        held = false;
    };
    return {
        getBoundingClientRect: () => {
            if (follows() && !held) rect = read();
            return (rect ??= read());
        },
        changeOpen: (open) => {
            if (open) forget();
            else held = true;
        },
        forget,
    };
}
