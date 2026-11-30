import { useEffect, useRef, type RefObject } from 'react';
import type { ScrollArea as BaseScrollArea } from '@base-ui/react/scroll-area';
import { findPageDirection, pageScroll } from '../../helpers/scroll';

type PressHandler = NonNullable<
    BaseScrollArea.Scrollbar.Props['onPointerDown']
>;

// A held press waits a moment before it repeats, as a native scrollbar does.
const FIRST_REPEAT = 300;
const REPEAT = 60;

/**
 * A press handler for a scrollbar that pages towards a press on its track, and pages again while the press is held,
 * until the thumb reaches the pointer. A press on the thumb keeps Base UI's drag.
 */
export default function useTrackPaging(
    viewportRef: RefObject<HTMLDivElement | null>,
    enabled: boolean
): PressHandler {
    const stopRef = useRef<(() => void) | null>(null);

    // A held press keeps a timer, so an area that unmounts stops it.
    useEffect(() => () => stopRef.current?.(), []);

    return (event) => {
        const bar = event.currentTarget;
        const thumb = bar.firstElementChild;
        const viewport = viewportRef.current;
        if (!enabled || !viewport || !(thumb instanceof HTMLElement)) return;
        // Only the main button pages, as on a native bar, so a right click never starts a repeat.
        if (event.button !== 0) return;
        if (event.target instanceof Node && thumb.contains(event.target)) {
            return;
        }
        // Base UI jumps to the press, so its own handler stops for a press that pages.
        event.preventBaseUIHandler();

        const vertical = bar.getAttribute('data-orientation') === 'vertical';
        let pointer = vertical ? event.clientY : event.clientX;
        let timer = 0;

        const page = (): boolean => {
            const rect = thumb.getBoundingClientRect();
            const direction = vertical
                ? findPageDirection(pointer, rect.top, rect.bottom)
                : findPageDirection(pointer, rect.left, rect.right);
            if (direction === 0) return false;
            if (vertical) {
                viewport.scrollTop = pageScroll(
                    viewport.scrollTop,
                    viewport.clientHeight,
                    viewport.scrollHeight,
                    direction
                );
            } else {
                viewport.scrollLeft = pageScroll(
                    viewport.scrollLeft,
                    viewport.clientWidth,
                    viewport.scrollWidth,
                    direction
                );
            }
            return true;
        };
        const repeat = (delay: number) => {
            timer = window.setTimeout(() => {
                if (page()) repeat(REPEAT);
            }, delay);
        };
        const follow = (move: PointerEvent) => {
            pointer = vertical ? move.clientY : move.clientX;
        };
        const stop = () => {
            clearTimeout(timer);
            bar.removeEventListener('pointermove', follow);
            bar.removeEventListener('pointerup', stop);
            bar.removeEventListener('pointercancel', stop);
            bar.removeEventListener('lostpointercapture', stop);
            stopRef.current = null;
        };

        stopRef.current?.();
        stopRef.current = stop;
        bar.setPointerCapture(event.pointerId);
        bar.addEventListener('pointermove', follow);
        bar.addEventListener('pointerup', stop);
        bar.addEventListener('pointercancel', stop);
        bar.addEventListener('lostpointercapture', stop);
        if (page()) repeat(FIRST_REPEAT);
    };
}
