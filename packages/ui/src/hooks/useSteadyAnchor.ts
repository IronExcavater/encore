import { useEffect, useState, type RefObject } from 'react';

import { createSteadyAnchor, type SteadyAnchor } from '../helpers/floating';

type Anchor = SteadyAnchor<DOMRect> & {
    readonly contextElement: Element | undefined;
};

type SteadyAnchorResult = {
    /** The anchor for the popup's positioner, or `undefined` when it is off, so the popup follows its trigger. */
    anchor: Anchor | undefined;
    /** Call it when the popup has closed, so the next opening reads the trigger's place again. */
    forget: () => void;
};

/** A popup anchor that keeps the trigger's place from when the popup opened. A scroll or a resize reads it again. */
export default function useSteadyAnchor(
    trigger: RefObject<HTMLElement | null>,
    enabled: boolean
): SteadyAnchorResult {
    const [anchor] = useState<Anchor>(() => ({
        ...createSteadyAnchor(
            () => trigger.current?.getBoundingClientRect() ?? new DOMRect()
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

    return { anchor: enabled ? anchor : undefined, forget: anchor.forget };
}
