import {
    findFindings,
    findCloses,
    MOVE_PX,
    type Finding,
    type MoveFinding,
    type OverflowFinding,
} from './changes';
import type { PageEvent, Session, Target } from './session';

const AXIS_SIZES = { x: 'width', y: 'height' } as const;
const EDGE_FIELDS = { left: 'x', top: 'y' } as const;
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
    const first = edges[0] ?? 0;
    return Math.max(0, ...edges.map((edge) => Math.abs(edge - first)));
}

// A page can make the same popup again, so every target with the identifier counts, and the largest move wins.
function describeAfter(
    session: Session,
    before: Session,
    finding: MoveFinding
): string {
    const identifier = before.targets[finding.target]?.identifier;
    const field = EDGE_FIELDS[finding.edge];
    const closes = session.targets.flatMap((target, index) =>
        target.identifier === identifier
            ? findCloses(session, index).map(({ start, end }) =>
                  session.frames
                      .slice(start, end + 1)
                      .flatMap((frame) => frame.samples[index]?.[field] ?? [])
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
    return `after ${Math.round(first)} → ${Math.round(last)} px`;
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

    const events = before.events.filter((event) => event.time <= start);
    const action = events.findLast((event) => event.type !== 'pointerup');
    if (action === undefined)
        return watches(session.frames[0]?.time, before.frames[0]?.time ?? 0);

    const describe = (source: Session, event: PageEvent) =>
        JSON.stringify([
            event.type,
            event.key,
            source.targets[event.target ?? -1]?.identifier,
        ]);
    const wanted = describe(before, action);
    // A person can hold the button for longer, so the time counts from the release.
    const last = events.at(-1) ?? action;
    return session.events.some((event, index) => {
        if (describe(session, event) !== wanted) return false;
        const from =
            last.type === 'pointerup'
                ? session.events
                      .slice(index)
                      .find((later) => later.type === 'pointerup')
                : event;
        return watches(from?.time, last.time);
    });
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

type Block = { title: string; change: string };

function describeMove(
    session: Session,
    finding: MoveFinding,
    before: Session | undefined
): Block {
    const source = before ?? session;
    const name = nameOf(source, finding.target);
    const from = Math.round(finding.from);
    const to = Math.round(finding.to);
    const edge = `${name} ${finding.edge} edge`;
    return {
        title: `${name} moved ${Math.abs(to - from)} px while closing`,
        change:
            before === undefined
                ? `${edge} — ${from} px → ${to} px over ${countOf(countMoves(source, finding), 'frame')}, opacity ${formatOpacity(finding.opacityFrom)} → ${formatOpacity(finding.opacityTo)}`
                : `${edge} — before ${from} → ${to} px, ${describeAfter(session, before, finding)}`,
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
        title: `The page overflowed for ${frames}`,
        change:
            before === undefined
                ? `${size} — ${past}`
                : `${size} — before ${past}, ${describeOverflow(session, before, finding)}`,
    };
}

function writeBlock(
    session: Session,
    finding: Finding,
    { expected, before }: ReportOptions
): string {
    const { title, change } =
        finding.kind === 'brief-overflow'
            ? describeFlash(session, finding, before)
            : describeMove(session, finding, before);
    const lines = [
        `**${title}**`,
        describeAction(before ?? session),
        change,
        expected ? `Expected behaviour — ${expected}` : null,
    ];
    return lines
        .filter((line) => line !== null)
        .map((line) => `${line}\n`)
        .join('');
}

/** Markdown with one block per finding. With `before`, the findings come from `before` and each block compares the two. */
export function writeReport(
    session: Session,
    options: ReportOptions = {}
): string {
    const source = options.before ?? session;
    const findings = findFindings(source);
    if (findings.length > 0) {
        const expected = options.expected?.trim();
        return findings
            .map((finding) =>
                writeBlock(session, finding, { ...options, expected })
            )
            .join('\n');
    }
    const first = source.frames[0]?.time ?? 0;
    const last = source.frames.at(-1)?.time ?? first;
    const seconds = ((last - first) / 1000).toLocaleString('en', {
        maximumFractionDigits: 1,
    });
    return `No findings in ${countOf(source.frames.length, 'frame')} over ${seconds} s.\n`;
}
