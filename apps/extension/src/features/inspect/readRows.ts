import {
    targetName,
    type Session,
    type TargetSample,
} from '@encore/capture/session';

/** How a target changed since the frame before. */
type SampleDelta = {
    x: number;
    y: number;
    width: number;
    height: number;
    opacity: number;
};

/** One target in one frame, for the inspector's table. */
export type TargetRow = {
    index: number;
    name: string;
    sample: TargetSample | null;
    /** `null` at the first frame, or when the target had no box in this frame or the one before. */
    delta: SampleDelta | null;
};

function compare(previous: TargetSample, current: TargetSample): SampleDelta {
    return {
        x: current.x - previous.x,
        y: current.y - previous.y,
        width: current.width - previous.width,
        height: current.height - previous.height,
        opacity: current.opacity - previous.opacity,
    };
}

/** Each target's box in a frame, and its change since the frame before. */
export function readRows(session: Session, frame: number): TargetRow[] {
    const current = session.frames[frame];
    const previous = session.frames[frame - 1];
    return session.targets.map((target, index) => {
        const sample = current?.samples[index] ?? null;
        const before = previous?.samples[index] ?? null;
        return {
            index,
            name: targetName(target),
            sample,
            delta: sample && before ? compare(before, sample) : null,
        };
    });
}
