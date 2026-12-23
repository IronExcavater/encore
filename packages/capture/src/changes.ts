import type { Frame, Session, TargetSample } from './session';

/** A box changes when a side moves by more than this, in px. */
export const MOVE_PX = 1;
/** Opacity changes when it moves by this or more. The recorder keeps two decimals. */
const FADE_STEP = 0.01 - 1e-9;
/** How long after its change a fade can show, in ms: a very busy page took up to 43 ms. */
const FADE_LAG_MS = 50;
/** An overflow is a flash when it ends sooner than this, in ms: 10 frames at 60 Hz. */
const BRIEF_MS = 160;

type TargetChange = 'appeared' | 'disappeared' | 'moved' | 'resized' | 'faded';

/** Something that happened to a target, or to the page itself, in one frame, for the timeline. */
export type Marker =
    | { frame: number; target: number; kind: TargetChange }
    | { frame: number; target: null; kind: 'overflowed' };

/** A target that moved while it faded out, or just before it left the page. */
export type MoveFinding = {
    kind: 'moved-while-closing';
    target: number;
    edge: 'left' | 'top';
    /** The edge at the start of the close, in px. */
    from: number;
    /** The edge at the last frame of the close, in px. */
    to: number;
    startFrame: number;
    endFrame: number;
    opacityFrom: number;
    opacityTo: number;
};

/** A page that scrolled for a moment, and then fitted the viewport again. */
export type OverflowFinding = {
    kind: 'brief-overflow';
    axis: 'x' | 'y';
    startFrame: number;
    endFrame: number;
    /** How far the page went past the viewport in each frame, in px. */
    amounts: number[];
};

/** An observation with numbers, never a guess at its cause. */
export type Finding = MoveFinding | OverflowFinding;

type Run = { target: number; start: number; end: number; left: boolean };

function readSample(
    session: Session,
    frame: number,
    target: number
): TargetSample | null | undefined {
    return session.frames[frame]?.samples[target];
}

function readTime(session: Session, frame: number): number {
    return session.frames[frame]?.time ?? 0;
}

// Whether a target has the same place as in the frame before.
function isStill(session: Session, frame: number, target: number): boolean {
    const previous = readSample(session, frame - 1, target);
    const current = readSample(session, frame, target);
    return previous?.x === current?.x && previous?.y === current?.y;
}

function compare(
    previous: TargetSample,
    current: TargetSample
): TargetChange[] {
    const kinds: TargetChange[] = [];
    const moved = Math.max(
        Math.abs(current.x - previous.x),
        Math.abs(current.y - previous.y)
    );
    const resized = Math.max(
        Math.abs(current.width - previous.width),
        Math.abs(current.height - previous.height)
    );
    if (moved > MOVE_PX) kinds.push('moved');
    if (resized > MOVE_PX) kinds.push('resized');
    if (Math.abs(current.opacity - previous.opacity) >= FADE_STEP)
        kinds.push('faded');
    return kinds;
}

function hasOverflowChange(session: Session, frame: number): boolean {
    const previous = session.frames[frame - 1]?.overflow;
    const current = session.frames[frame]?.overflow;
    return previous?.x !== current?.x || previous?.y !== current?.y;
}

/** Each change of the page and its targets against the frame before, in frame order. */
export function findMarkers(session: Session): Marker[] {
    const markers: Marker[] = [];
    for (let frame = 1; frame < session.frames.length; frame++) {
        if (hasOverflowChange(session, frame))
            markers.push({ frame, target: null, kind: 'overflowed' });
        for (let target = 0; target < session.targets.length; target++) {
            const previous = readSample(session, frame - 1, target);
            const current = readSample(session, frame, target);
            // A target that the recorder doesn't track yet has no index, and that is no change.
            if (previous === undefined || current === undefined) continue;
            if (previous === null && current === null) continue;
            if (previous === null)
                markers.push({ frame, target, kind: 'appeared' });
            else if (current === null)
                markers.push({ frame, target, kind: 'disappeared' });
            else
                for (const kind of compare(previous, current))
                    markers.push({ frame, target, kind });
        }
    }
    return markers;
}

// The stretches of frames where a target has a box, and whether it left the page after each one.
function findRuns(session: Session, target: number): Run[] {
    const runs: Run[] = [];
    let start: number | null = null;
    for (let frame = 0; frame <= session.frames.length; frame++) {
        const sample = readSample(session, frame, target);
        const hasBox = sample !== null && sample !== undefined;
        if (hasBox && start === null) start = frame;
        if (hasBox || start === null) continue;
        runs.push({
            target,
            start,
            end: frame - 1,
            left: frame < session.frames.length,
        });
        start = null;
    }
    return runs;
}

// The last frame before the close: the frame before the last one at the highest opacity, before it falls to the end.
function findCloseStart(session: Session, run: Run): number {
    const opacity = (frame: number) =>
        readSample(session, frame, run.target)?.opacity ?? 0;
    let start = run.end;
    while (start > run.start && opacity(start - 1) >= opacity(start)) start--;
    while (start < run.end && opacity(start + 1) === opacity(start)) start++;
    if (start === run.end) return start;
    const lastFull = start;
    const lagStart = readTime(session, lastFull + 1) - FADE_LAG_MS;
    start = Math.max(lastFull - 1, run.start);
    while (start > run.start && readTime(session, start) >= lagStart) start--;
    // The close starts at the last frame before the move, so the still frames before it don't count.
    while (start < lastFull - 1 && isStill(session, start + 1, run.target))
        start++;
    return start;
}

/** The first and last frame of each finished close of a target. */
export function findCloses(
    session: Session,
    target: number
): { start: number; end: number }[] {
    return findRuns(session, target).flatMap((run) => {
        const isHidden = readSample(session, run.end, target)?.opacity === 0;
        if (!run.left && !isHidden) return [];
        const start = findCloseStart(session, run);
        // With no fade, a target closes in its last frame before it leaves the page.
        const isFade = start < run.end;
        return {
            start: isFade ? start : Math.max(run.end - 1, run.start),
            end: run.end,
        };
    });
}

function checkRun(session: Session, run: Run): MoveFinding | null {
    const reason = session.targets[run.target]?.reason;
    let start = findCloseStart(session, run);
    if (start === run.end) {
        // With no fade, only a popup or a picked target that leaves the page counts, so its own contents don't repeat it.
        if (!run.left || reason === 'pointer' || run.end === run.start)
            return null;
        start = run.end - 1;
    }
    const first = readSample(session, start, run.target);
    const last = readSample(session, run.end, run.target);
    if (!first || !last) return null;
    const dx = last.x - first.x;
    const dy = last.y - first.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= MOVE_PX) return null;
    const isLeft = Math.abs(dx) >= Math.abs(dy);
    return {
        kind: 'moved-while-closing',
        target: run.target,
        edge: isLeft ? 'left' : 'top',
        from: isLeft ? first.x : first.y,
        to: isLeft ? last.x : last.y,
        startFrame: start,
        endFrame: run.end,
        opacityFrom: first.opacity,
        opacityTo: last.opacity,
    };
}

// The stretches where the page overflowed for a moment, with frames that fit before and after.
function findFlashes(session: Session, axis: 'x' | 'y'): OverflowFinding[] {
    const flashes: OverflowFinding[] = [];
    let start: number | null = null;
    for (const [index, frame] of session.frames.entries()) {
        const overflows = frame.overflow[axis] > 0;
        if (overflows && start === null) start = index;
        if (overflows || start === null) continue;
        const isBrief = frame.time - readTime(session, start) < BRIEF_MS;
        if (start > 0 && isBrief)
            flashes.push({
                kind: 'brief-overflow',
                axis,
                startFrame: start,
                endFrame: index - 1,
                amounts: session.frames
                    .slice(start, index)
                    .map(({ overflow }) => overflow[axis]),
            });
        start = null;
    }
    return flashes;
}

/** The targets that moved as they closed, and then the moments when the page overflowed. */
export function findFindings(session: Session): Finding[] {
    const moves = session.targets
        .flatMap((_, target) => findRuns(session, target))
        .map((run) => checkRun(session, run))
        .filter((finding) => finding !== null);
    return [
        ...moves,
        ...findFlashes(session, 'x'),
        ...findFlashes(session, 'y'),
    ];
}

// Every recorded value of a frame but its times, so a change under the marker limits still counts.
function readValues(frame: Frame): string {
    return JSON.stringify([frame.samples, frame.overflow, frame.focus]);
}

/** Drops the quiet frames after the last event and the last change, and keeps one frame after them. */
export function trimTail(session: Session): Session {
    const lastEvent = session.events.at(-1);
    const eventFrame =
        lastEvent === undefined
            ? -1
            : session.frames.findLastIndex(
                  (frame) => frame.time <= lastEvent.time
              );
    const changeFrame = session.frames.findLastIndex((frame, index) => {
        const previous = session.frames[index - 1];
        return (
            previous !== undefined && readValues(previous) !== readValues(frame)
        );
    });
    const keep = Math.max(eventFrame, changeFrame) + 2;
    return { ...session, frames: session.frames.slice(0, keep) };
}
