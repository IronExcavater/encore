import { clearOutlines, drawOutlines } from './overlay';
import { describeElement } from './targets';

const LISTEN = { capture: true, passive: false } as const;

// Every event of a press, so the page never reacts to the one that picks, and an open menu stays open.
const PRESS_EVENTS = [
    'pointerdown',
    'mousedown',
    'pointerup',
    'mouseup',
    'click',
] as const;

export type Picker = {
    /** Ends the picking with no element, and removes the outline. */
    stop(): void;
};

/**
 * Outlines the element under the pointer until a click picks it or Escape ends it, and gives the element or `null`.
 * It runs before a capture, so unlike the recorder it can take events from the page.
 */
export function startPicker(onEnd: (picked: Element | null) => void): Picker {
    let hovered: Element | null = null;

    const draw = () => {
        if (hovered === null) return;
        const { x, y, width, height } = hovered.getBoundingClientRect();
        const label = describeElement(hovered);
        drawOutlines([{ x, y, width, height, label }], location.origin);
    };
    const hover = (event: Event) => {
        if (!(event.target instanceof Element) || event.target === hovered)
            return;
        hovered = event.target;
        draw();
    };
    const takeEvent = (event: Event) => {
        event.preventDefault();
        event.stopImmediatePropagation();
    };
    const press = (event: Event) => {
        takeEvent(event);
        // A click ends the press, so the page gets none of its events.
        if (event.type === 'click' && event.target instanceof Element)
            end(event.target);
    };
    const cancel = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return;
        takeEvent(event);
        end(null);
    };
    const leavePage = () => end(null);
    const removeListeners = () => {
        window.removeEventListener('pointermove', hover, LISTEN);
        window.removeEventListener('scroll', draw, LISTEN);
        window.removeEventListener('keydown', cancel, LISTEN);
        window.removeEventListener('pagehide', leavePage, LISTEN);
        for (const type of PRESS_EVENTS)
            window.removeEventListener(type, press, LISTEN);
        clearOutlines();
    };
    const end = (picked: Element | null) => {
        removeListeners();
        onEnd(picked);
    };

    window.addEventListener('pointermove', hover, LISTEN);
    window.addEventListener('scroll', draw, LISTEN);
    window.addEventListener('keydown', cancel, LISTEN);
    window.addEventListener('pagehide', leavePage, LISTEN);
    for (const type of PRESS_EVENTS)
        window.addEventListener(type, press, LISTEN);

    return { stop: removeListeners };
}
