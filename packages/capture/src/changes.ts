import type { Frame, Session, TargetSample } from './session';

/** A box changes when a side moves by more than this, in px. */
export const MOVE_PX = 1;
/** Opacity changes when it moves by this or more. The recorder keeps two decimals. */
const FADE_STEP = 0.01 - 1e-9;
/** How long after its change a fade can show, in ms: a very busy page took up to 43 ms. */
const FADE_LAG_MS = 50;
/** One frame at 60 Hz, in ms. */
const FRAME_MS = 17;
/** An opacity that holds for longer than this, in ms, is a state like disabled, not a step of a fade. */
const HOLD_MS = 250;
/** An overflow is a flash when it ends sooner than this, in ms: 10 frames at 60 Hz. */
const BRIEF_MS = 160;

/** How much of the quiet time before the first event or change stays, in ms. */
const LEAD_MS = 100;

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
    /** The edge at its farthest place from the start, in px, which a jump that comes back leaves again. */
    farthest: number;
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

type Run = { start: number; end: number; left: boolean };

/** The frames in which a target closed. With no fade, they are the last two before it left the page. */
export type Close = { start: number; end: number; isFade: boolean };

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

/** The stretches of frames that follow each other with a change, as their first and last frame. */
export function findChangeRuns(
    markers: readonly Marker[]
): { start: number; end: number }[] {
    const runs: { start: number; end: number }[] = [];
    for (const { frame } of markers) {
        const last = runs.at(-1);
        if (last !== undefined && frame <= last.end + 1) last.end = frame;
        else runs.push({ start: frame, end: frame });
    }
    return runs;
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
            start,
            end: frame - 1,
            left: frame < session.frames.length,
        });
        start = null;
    }
    return runs;
}

function readOpacity(session: Session, frame: number, target: number): number {
    return readSample(session, frame, target)?.opacity ?? 0;
}

// The last frame at full opacity before the fade that ends at `end`, or `end` itself when nothing fades.
function findFadeStart(
    session: Session,
    target: number,
    first: number,
    end: number
): number {
    let start = end;
    for (let frame = end - 1; frame >= first; frame--) {
        const opacity = readOpacity(session, frame, target);
        const next = readOpacity(session, start, target);
        if (opacity < next) break;
        if (opacity > next) start = frame;
        else if (readTime(session, start) - readTime(session, frame) > HOLD_MS)
            break;
    }
    return start;
}

// The last frame before the close, which can move the target a moment before its fade shows.
function findCloseStart(
    session: Session,
    target: number,
    first: number,
    end: number
): number {
    const lastFull = findFadeStart(session, target, first, end);
    if (lastFull === end) return end;
    // A page that freezes shows its fade late, so the fade counts from one frame after the last full one.
    const fadeTime = Math.min(
        readTime(session, lastFull + 1),
        readTime(session, lastFull) + FRAME_MS
    );
    const lagStart = fadeTime - FADE_LAG_MS;
    let start = Math.max(lastFull - 1, first);
    while (start > first && readTime(session, start) >= lagStart) start--;
    // The close starts at the last frame before the move, so the still frames before it don't count.
    while (start < lastFull - 1 && isStill(session, start + 1, target)) start++;
    return start;
}

// A target closes when its opacity reaches 0, or when it leaves the page while it still shows.
function findCloseEnds(session: Session, target: number, run: Run): number[] {
    const ends: number[] = [];
    for (let frame = run.start + 1; frame <= run.end; frame++) {
        const isHidden = readOpacity(session, frame, target) === 0;
        if (isHidden && readOpacity(session, frame - 1, target) > 0)
            ends.push(frame);
    }
    if (run.left && readOpacity(session, run.end, target) > 0)
        ends.push(run.end);
    return ends;
}

/** The finished closes of a target, in frame order. */
export function findCloses(session: Session, target: number): Close[] {
    return findRuns(session, target).flatMap((run) =>
        findCloseEnds(session, target, run).map((end, index, ends) => {
            const first = ends[index - 1] ?? run.start;
            const start = findCloseStart(session, target, first, end);
            const isFade = start < end;
            return {
                start: isFade ? start : Math.max(end - 1, first),
                end,
                isFade,
            };
        })
    );
}

/** The place of an edge that is farthest from its first one, and the last of them when two are as far. */
export function findFarthest(edges: readonly number[]): number {
    const first = edges[0] ?? 0;
    return edges.reduce(
        (far, edge) =>
            Math.abs(edge - first) >= Math.abs(far - first) ? edge : far,
        first
    );
}

function checkClose(
    session: Session,
    target: number,
    { start, end, isFade }: Close
): MoveFinding | null {
    // With no fade, a clicked target doesn't count, because it repeats the finding of the popup around it.
    if (!isFade && session.targets[target]?.reason === 'pointer') return null;
    const first = readSample(session, start, target);
    const last = readSample(session, end, target);
    if (!first || !last) return null;
    const samples = session.frames
        .slice(start, end + 1)
        .flatMap((frame) => frame.samples[target] ?? []);
    const farX = findFarthest(samples.map(({ x }) => x));
    const farY = findFarthest(samples.map(({ y }) => y));
    const dx = Math.abs(farX - first.x);
    const dy = Math.abs(farY - first.y);
    if (Math.max(dx, dy) <= MOVE_PX) return null;
    const isLeft = dx >= dy;
    return {
        kind: 'moved-while-closing',
        target,
        edge: isLeft ? 'left' : 'top',
        from: isLeft ? first.x : first.y,
        to: isLeft ? last.x : last.y,
        farthest: isLeft ? farX : farY,
        startFrame: start,
        endFrame: end,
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
        .flatMap((_, target) =>
            findCloses(session, target).map((close) =>
                checkClose(session, target, close)
            )
        )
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

function hasChange(session: Session, frame: number): boolean {
    const previous = session.frames[frame - 1];
    const current = session.frames[frame];
    if (previous === undefined || current === undefined) return false;
    return readValues(previous) !== readValues(current);
}

/** Drops the quiet frames before the first event or change and after the last one, so the timeline shows the action. */
export function trimQuiet(session: Session): Session {
    const { frames, events } = session;
    const lastEvent = events.at(-1);
    const eventFrame =
        lastEvent === undefined
            ? -1
            : frames.findLastIndex((frame) => frame.time <= lastEvent.time);
    const changeFrame = frames.findLastIndex((_, index) =>
        hasChange(session, index)
    );
    const end = Math.max(eventFrame, changeFrame) + 2;

    const firstChange = frames.findIndex((_, index) =>
        hasChange(session, index)
    );
    const firstTime = Math.min(
        events[0]?.time ?? Infinity,
        frames[firstChange]?.time ?? Infinity
    );
    const lead = frames.findIndex((frame) => frame.time >= firstTime - LEAD_MS);
    // After a pause the lead can start on the changed frame, but a finding needs the frame before it.
    const start = firstChange === -1 ? lead : Math.min(lead, firstChange - 1);
    return shiftTimes({
        ...session,
        frames: frames.slice(Math.max(start, 0), end),
    });
}

// Counts every time from the first frame or event that stays, so the timeline has no negative time.
function shiftTimes(session: Session): Session {
    const from = Math.min(
        session.frames[0]?.time ?? 0,
        session.events[0]?.time ?? Infinity
    );
    const shift = (time: number) => Math.round((time - from) * 10) / 10;
    return {
        ...session,
        frames: session.frames.map((frame) => ({
            ...frame,
            time: shift(frame.time),
        })),
        events: session.events.map((event) => ({
            ...event,
            time: shift(event.time),
        })),
        endTime: shift(session.endTime),
    };
}
