import {
    findFindings,
    findCloses,
    findFarthest,
    MOVE_PX,
    type Finding,
    type MoveFinding,
    type OverflowFinding,
} from './changes';
import {
    targetName,
    type PageEvent,
    type Session,
    type Target,
} from './session';

const AXIS_SIZES = { x: 'width', y: 'height' } as const;
const EDGE_FIELDS = { left: 'x', top: 'y' } as const;
// React makes these IDs, like `base-ui-_r_3_` or `radix-:r3:`, and gives another one after each mount.
const GENERATED_ID = /^([^#[.]+)#(?=[^[.]*(?:_r_|[:«]r))[^[.]*/i;
// A longer name is cut, so a page can't fill a report.
const MAX_NAME = 120;

/** What a report adds to a capture. */
export type ReportOptions = {
    /** What the person expected to see, like `fade out at the original position`. */
    expected?: string | undefined;
    /** A first capture, like one before a fix, whose findings the report compares with this capture. */
    before?: Session | undefined;
};

function formatOpacity(value: number): string {
    return String(Math.round(value * 100) / 100);
}

function countOf(count: number, word: string): string {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
}

// A code span needs a fence longer than every run of backticks inside it.
function toCode(text: string): string {
    const runs = text.match(/`+/g) ?? [];
    const fence = '`'.repeat(Math.max(0, ...runs.map((run) => run.length)) + 1);
    const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
    return `${fence}${pad}${text}${pad}${fence}`;
}

// A report goes into issues as markdown, so a name can't add a link, an image or a line.
function writeName(target: Target): string {
    const clean = (text: string) =>
        text.replace(/\p{Cc}+/gu, ' ').slice(0, MAX_NAME);
    if (target.name === undefined) return toCode(clean(target.identifier));
    return clean(target.name).replace(/[\\`*_{}[\]()<>#+!|~]/g, '\\$&');
}

function nameOf(session: Session, target: number | null): string {
    const found = target === null ? undefined : session.targets[target];
    return found === undefined ? 'the page' : writeName(found);
}

function describeAction(session: Session): string | null {
    const names = session.events
        .filter((event) => event.type === 'pointerdown')
        .map((event) => nameOf(session, event.target));
    return names.length === 0
        ? null
        : `Action — pointer down on ${names.join(', then ')}`;
}

// The frames in which the edge moved, which can be fewer than the frames of the close.
function countMoves(session: Session, finding: MoveFinding): number {
    let moves = 0;
    for (
        let frame = finding.startFrame + 1;
        frame <= finding.endFrame;
        frame++
    ) {
        const previous = session.frames[frame - 1]?.samples[finding.target];
        const current = session.frames[frame]?.samples[finding.target];
        if (!previous || !current) continue;
        const edge = finding.edge;
        if (previous[EDGE_FIELDS[edge]] !== current[EDGE_FIELDS[edge]]) moves++;
    }
    return moves;
}

// How far an edge moved from its first place.
function measureMove(edges: number[]): number {
    return Math.abs(findFarthest(edges) - (edges[0] ?? 0));
}

// The places of an edge from its first to its last, with the farthest one between them when it came back.
function writePath(
    { from, farthest, to }: Pick<MoveFinding, 'from' | 'farthest' | 'to'>,
    unit = ''
): string {
    const stops =
        Math.abs(farthest - to) > MOVE_PX ? [from, farthest, to] : [from, to];
    return stops.map((stop) => `${Math.round(stop)}${unit}`).join(' → ');
}

function toMatchKey(target: Target | undefined): string | undefined {
    return target?.identifier.replace(GENERATED_ID, '$1');
}

// The same element in two captures: its identifier with no generated ID, or the name that a person gave both.
function isSameTarget(a: Target | undefined, b: Target | undefined): boolean {
    if (a === undefined || b === undefined) return false;
    if (a.name !== undefined && a.name === b.name) return true;
    return toMatchKey(a) === toMatchKey(b);
}

// A person can name an element in the second capture only, so an unnamed one takes that name when just one matches.
function borrowNames(before: Session, session: Session): Session {
    const targets = before.targets.map((target) => {
        if (target.name !== undefined) return target;
        const matches = session.targets.filter((other) =>
            isSameTarget(target, other)
        );
        const name = matches.length === 1 ? matches[0]?.name : undefined;
        return name === undefined ? target : { ...target, name };
    });
    return { ...before, targets };
}

// The last press or key up to a time, as text that is the same in another capture of the same action.
function findAction(session: Session, until: number): string | null {
    const action = session.events.findLast(
        (event) => event.type !== 'pointerup' && event.time <= until
    );
    return action === undefined ? null : describeEvent(session, action);
}

function describeEvent(session: Session, event: PageEvent): string {
    const target = session.targets[event.target ?? -1];
    return JSON.stringify([event.type, event.key, toMatchKey(target)]);
}

// The action before a close counts to its first faded frame, because an open popup can still drift before the action.
function findCloseAction(
    session: Session,
    target: number,
    { start, end }: { start: number; end: number }
): string | null {
    const full = session.frames[start]?.samples[target]?.opacity ?? 1;
    const faded = session.frames
        .slice(start, end + 1)
        .find((frame) => (frame.samples[target]?.opacity ?? 1) < full);
    const last = faded ?? session.frames[end];
    return findAction(session, last?.time ?? 0);
}

function findMoveAction(session: Session, finding: MoveFinding): string | null {
    const { target, startFrame: start, endFrame: end } = finding;
    return findCloseAction(session, target, { start, end });
}

// A page can make the same popup again, so every close after the same action counts, and the largest move wins.
function describeAfter(
    session: Session,
    before: Session,
    finding: MoveFinding
): string {
    const wanted = before.targets[finding.target];
    const action = findMoveAction(before, finding);
    const field = EDGE_FIELDS[finding.edge];
    const closes = session.targets.flatMap((target, index) =>
        isSameTarget(target, wanted)
            ? findCloses(session, index)
                  .filter(
                      (close) =>
                          findCloseAction(session, index, close) === action
                  )
                  .map(({ start, end }) =>
                      session.frames
                          .slice(start, end + 1)
                          .flatMap(
                              (frame) => frame.samples[index]?.[field] ?? []
                          )
                  )
            : []
    );
    const edges = closes.sort((a, b) => measureMove(b) - measureMove(a))[0];
    const first = edges?.[0];
    const last = edges?.at(-1);
    if (!edges || first === undefined || last === undefined)
        return 'after not captured';
    if (measureMove(edges) <= MOVE_PX)
        return `after ${Math.round(first)} px throughout`;
    const path = { from: first, farthest: findFarthest(edges), to: last };
    return `after ${writePath(path)} px`;
}

/** Whether a capture repeats an action of the one before, like a check of a fix, so a comparison of the two says something. */
export function repeatsAction(session: Session, before: Session): boolean {
    const readActions = (from: Session) =>
        from.events
            .filter((event) => event.type !== 'pointerup')
            .map((event) => describeEvent(from, event));
    const actions = readActions(session);
    const wanted = readActions(before);
    // Two sites can both have a plain button, so only captures of one site compare on their own.
    if (session.origin !== before.origin) return false;
    if (wanted.length === 0) return actions.length === 0;
    return wanted.some((action) => actions.includes(action));
}

// The second capture has to repeat the action and watch for as long after it, or an early stop reads as a fix.
function watchesAction(
    session: Session,
    before: Session,
    { startFrame, endFrame }: OverflowFinding
): boolean {
    const start = before.frames[startFrame]?.time ?? 0;
    const end = before.frames[endFrame]?.time ?? start;
    const watches = (from: number | undefined, beforeFrom: number) =>
        from !== undefined && session.endTime - from >= end - beforeFrom;

    const wanted = findAction(before, start);
    const last = before.events.findLast((event) => event.time <= start);
    if (wanted === null || last === undefined)
        return watches(session.frames[0]?.time, before.frames[0]?.time ?? 0);

    // A person can hold the button for longer, so the time counts from the release.
    return session.events.some((event, index) => {
        if (describeEvent(session, event) !== wanted) return false;
        const from =
            last.type === 'pointerup'
                ? session.events
                      .slice(index)
                      .find((later) => later.type === 'pointerup')
                : event;
        return watches(from?.time, last.time);
    });
}

// Whether the comparison of a finding from the first capture already covers one from the second.
function isCovered(
    session: Session,
    finding: Finding,
    before: Session,
    first: Finding
): boolean {
    if (finding.kind === 'brief-overflow')
        return (
            first.kind === 'brief-overflow' &&
            first.axis === finding.axis &&
            watchesAction(session, before, first)
        );
    return (
        first.kind === 'moved-while-closing' &&
        first.edge === finding.edge &&
        isSameTarget(
            session.targets[finding.target],
            before.targets[first.target]
        ) &&
        findMoveAction(session, finding) === findMoveAction(before, first)
    );
}

function describeOverflow(
    session: Session,
    before: Session,
    finding: OverflowFinding
): string {
    if (!watchesAction(session, before, finding)) return 'after not captured';
    const amounts = session.frames
        .map((frame) => frame.overflow[finding.axis])
        .filter((amount) => amount > 0);
    if (amounts.length === 0) return 'after 0 px throughout';
    return `after up to ${Math.max(...amounts)} px over ${countOf(amounts.length, 'frame')}`;
}

// The first line of a finding. The report writes the name as markdown, and the inspector as plain text.
function writeTitle(finding: Finding, name: string): string {
    if (finding.kind === 'brief-overflow')
        return `The page overflowed for ${countOf(finding.amounts.length, 'frame')}`;
    const moved = Math.abs(
        Math.round(finding.farthest) - Math.round(finding.from)
    );
    return `${name} moved ${moved} px while closing`;
}

/** A finding in one line of plain text, like `Column menu moved 90 px while closing`. */
export function describeFinding(session: Session, finding: Finding): string {
    const target =
        finding.kind === 'brief-overflow'
            ? undefined
            : session.targets[finding.target];
    return writeTitle(finding, target === undefined ? '' : targetName(target));
}

type Block = { title: string; change: string };

function describeMove(
    session: Session,
    finding: MoveFinding,
    before: Session | undefined
): Block {
    const source = before ?? session;
    const name = nameOf(source, finding.target);
    const edge = `${name} ${finding.edge} edge`;
    return {
        title: writeTitle(finding, name),
        change:
            before === undefined
                ? `${edge} — ${writePath(finding, ' px')} over ${countOf(countMoves(source, finding), 'frame')}, opacity ${formatOpacity(finding.opacityFrom)} → ${formatOpacity(finding.opacityTo)}`
                : `${edge} — before ${writePath(finding)} px, ${describeAfter(session, before, finding)}`,
    };
}

function describeFlash(
    session: Session,
    finding: OverflowFinding,
    before: Session | undefined
): Block {
    const frames = countOf(finding.amounts.length, 'frame');
    const amounts = finding.amounts.map((amount) => `${amount} px`).join(', ');
    const size = `Document ${AXIS_SIZES[finding.axis]}`;
    const past = `${amounts} past the viewport over ${frames}`;
    return {
        title: writeTitle(finding, ''),
        change:
            before === undefined
                ? `${size} — ${past}`
                : `${size} — before ${past}, ${describeOverflow(session, before, finding)}`,
    };
}

function writeBlock(
    session: Session,
    finding: Finding,
    before: Session | undefined,
    { expected, isNew }: { expected: string | undefined; isNew: boolean }
): string {
    const { title, change } =
        finding.kind === 'brief-overflow'
            ? describeFlash(session, finding, before)
            : describeMove(session, finding, before);
    const lines = [
        `**${title}**`,
        isNew ? 'Only in the second capture' : null,
        describeAction(before ?? session),
        change,
        expected ? `Expected behaviour — ${expected}` : null,
    ];
    return lines
        .filter((line) => line !== null)
        .map((line) => `${line}\n`)
        .join('');
}

/** Markdown with one block per finding. With `before`, its findings compare the two captures, and then come the new ones. */
export function writeReport(
    session: Session,
    options: ReportOptions = {}
): string {
    const before = options.before && borrowNames(options.before, session);
    const expected = options.expected?.trim();
    const firsts = before === undefined ? [] : findFindings(before);
    const isNew = before !== undefined;
    const others = findFindings(session).filter(
        (finding) =>
            before === undefined ||
            !firsts.some((first) => isCovered(session, finding, before, first))
    );
    const blocks = [
        ...firsts.map((finding) =>
            writeBlock(session, finding, before, { expected, isNew: false })
        ),
        ...others.map((finding) =>
            writeBlock(session, finding, undefined, { expected, isNew })
        ),
    ];
    if (blocks.length > 0) return blocks.join('\n');
    const first = session.frames[0]?.time ?? 0;
    const last = session.frames.at(-1)?.time ?? first;
    const seconds = ((last - first) / 1000).toLocaleString('en', {
        maximumFractionDigits: 1,
    });
    return `No findings in ${countOf(session.frames.length, 'frame')} over ${seconds} s.\n`;
}
