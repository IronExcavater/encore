import type { Session } from '@encore/capture/session';

/** A capture in one line, like `Capture 1 · 0.2 s · 12 frames`. */
export function describeCapture(session: Session, number: number): string {
    const first = session.frames[0]?.time ?? 0;
    const last = session.frames.at(-1)?.time ?? first;
    const seconds = ((last - first) / 1000).toFixed(1);
    const count = session.frames.length;
    return `Capture ${number} · ${seconds} s · ${count} ${count === 1 ? 'frame' : 'frames'}`;
}
