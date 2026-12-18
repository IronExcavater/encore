import { useEffect, useRef, type PointerEvent, type RefObject } from 'react';
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
} from '@encore/icons';

import useReducedMotion from '../../hooks/useReducedMotion';

const SCROLL_STEP = 40;
const REPEAT_DELAY = 400;
const REPEAT_INTERVAL = 50;

const ICONS = {
    vertical: { start: ChevronUp, end: ChevronDown },
    horizontal: { start: ChevronLeft, end: ChevronRight },
} as const;

type ScrollArrowProps = {
    axis: 'vertical' | 'horizontal';
    direction: 'start' | 'end';
    viewportRef: RefObject<HTMLDivElement | null>;
};

/** An arrow at one end of a ScrollArea bar, which scrolls one step, and again while a person holds it. */
export default function ScrollArrow({
    axis,
    direction,
    viewportRef,
}: ScrollArrowProps) {
    const isReduced = useReducedMotion();
    const timers = useRef<{ delay?: number; repeat?: number }>({});
    const Icon = ICONS[axis][direction];

    const stop = () => {
        window.clearTimeout(timers.current.delay);
        window.clearInterval(timers.current.repeat);
        timers.current = {};
    };
    useEffect(() => stop, []);

    const scroll = (behavior: ScrollBehavior) => {
        const viewport = viewportRef.current;
        if (!viewport) return;
        const isRtl =
            axis === 'horizontal' &&
            getComputedStyle(viewport).direction === 'rtl';
        // A right-to-left area scrolls to its end with a negative offset.
        const sign = (direction === 'end' ? 1 : -1) * (isRtl ? -1 : 1);
        const offset = sign * SCROLL_STEP;
        viewport.scrollBy(
            axis === 'vertical'
                ? { top: offset, behavior }
                : { left: offset, behavior }
        );
    };

    const start = (event: PointerEvent) => {
        if (event.button !== 0) return;
        // The button takes no focus, so the focus stays where the person left it.
        event.preventDefault();
        // A press on the track jumps the scroll there, so the press stops at the arrow.
        event.stopPropagation();
        stop();
        scroll(isReduced ? 'instant' : 'smooth');
        // A held arrow scrolls in plain steps, as a Windows bar does, because eased steps would overlap.
        timers.current.delay = window.setTimeout(() => {
            timers.current.repeat = window.setInterval(
                () => scroll('instant'),
                REPEAT_INTERVAL
            );
        }, REPEAT_DELAY);
    };

    return (
        <button
            type="button"
            tabIndex={-1}
            aria-hidden
            data-part="arrow"
            data-direction={direction}
            onPointerDown={start}
            onPointerUp={stop}
            onPointerCancel={stop}
            onPointerLeave={stop}
        >
            <Icon aria-hidden />
        </button>
    );
}
