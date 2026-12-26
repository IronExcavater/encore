import type { Finding, Marker } from '@encore/capture/changes';
import type { Session } from '@encore/capture/session';

/** The first frame that shows a finding: where the page overflows, or where the target changes in its close. */
export function findFindingFrame(
    markers: readonly Marker[],
    finding: Finding
): number {
    if (finding.kind === 'brief-overflow') return finding.startFrame;
    const change = markers.find(
        ({ frame, target }) =>
            target === finding.target && frame > finding.startFrame
    );
    return change?.frame ?? finding.startFrame;
}

/** The first frame that the browser painted at or after a time, or the last one. */
export function findTimeFrame(session: Session, time: number): number {
    const index = session.frames.findIndex((frame) => frame.time >= time);
    return index === -1 ? Math.max(session.frames.length - 1, 0) : index;
}
