import { useEffect, useRef, useState, type RefObject } from 'react';

import { createSteadyAnchor, type SteadyAnchor } from '../helpers/floating';

type Anchor = SteadyAnchor<DOMRect> & {
    readonly contextElement: Element | undefined;
};

type SteadyAnchorResult = {
    /** The anchor for the popup's positioner. When it isn't steady, it follows the trigger while the popup is open. */
    anchor: Anchor;
    /** Call it when the popup starts to open or close, so it fades out where it was. */
    changeOpen: (open: boolean) => void;
    /** Call it when the popup has closed, so the next opening reads the trigger's place again. */
    forget: () => void;
};

/**
 * A popup anchor on the trigger. When `enabled`, it keeps the trigger's place from when the popup opened, and a scroll
 * or a resize reads it again. Either way, a closing popup keeps its place.
 */
export default function useSteadyAnchor(
    trigger: RefObject<HTMLElement | null>,
    enabled: boolean
): SteadyAnchorResult {
    // Floating UI reads the anchor outside of render, so a ref gives it the current setting.
    const steady = useRef(enabled);
    useEffect(() => {
        steady.current = enabled;
    }, [enabled]);
    const [anchor] = useState<Anchor>(() => ({
        ...createSteadyAnchor(
            () => trigger.current?.getBoundingClientRect() ?? new DOMRect(),
            () => !steady.current
        ),
        // Floating UI finds the scroll parents from this element, so a scroll still moves the popup.
        get contextElement() {
            return trigger.current ?? undefined;
        },
    }));

    useEffect(() => {
        if (!enabled) return;
        const { forget } = anchor;
        // A capture listener on the window hears the scroll of every element, before Floating UI reads the anchor.
        window.addEventListener('scroll', forget, {
            capture: true,
            passive: true,
        });
        window.addEventListener('resize', forget);
        return () => {
            window.removeEventListener('scroll', forget, { capture: true });
            window.removeEventListener('resize', forget);
        };
    }, [anchor, enabled]);

    return { anchor, changeOpen: anchor.changeOpen, forget: anchor.forget };
}
