import {
    targetName,
    type PageEvent,
    type Session,
} from '@encore/capture/session';

const POINTER_ACTIONS = {
    pointerdown: 'Pointer down',
    pointerup: 'Pointer up',
} as const;

/** The time of a frame or an event from the start of the capture, like `+48 ms`. */
export function formatOffset(time: number): string {
    return `+${Math.round(time)} ms`;
}

/** A number of a box, like `495.5`. */
export function formatValue(value: number, digits: number): string {
    return value.toLocaleString('en', { maximumFractionDigits: digits });
}

/** How far a number changed since the frame before, like `+90`, or `null` when it stayed. */
export function formatChange(
    change: number | null,
    digits: number
): string | null {
    if (change === null) return null;
    const delta = change.toLocaleString('en', {
        maximumFractionDigits: digits,
        signDisplay: 'exceptZero',
    });
    return delta === '0' ? null : delta;
}

/** An event in one line, like `+32 ms · Pointer down on Move right`. */
export function describeEvent(event: PageEvent, session: Session): string {
    const action =
        event.type === 'key'
            ? `${event.key ?? 'A'} key`
            : POINTER_ACTIONS[event.type];
    const target =
        event.target === null ? undefined : session.targets[event.target];
    const place = target === undefined ? '' : ` on ${targetName(target)}`;
    return `${formatOffset(event.time)} · ${action}${place}`;
}
