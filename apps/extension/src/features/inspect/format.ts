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

/** A number in a cell, with its change since the frame before when it changed, like `495 (+90)`. */
export function formatCell(
    value: number,
    change: number | null,
    digits: number
): string {
    const text = value.toLocaleString('en', { maximumFractionDigits: digits });
    if (change === null) return text;
    const delta = change.toLocaleString('en', {
        maximumFractionDigits: digits,
        signDisplay: 'exceptZero',
    });
    return delta === '0' ? text : `${text} (${delta})`;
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
