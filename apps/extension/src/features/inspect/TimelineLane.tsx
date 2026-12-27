import clsx from 'clsx';

import {
    findChangeRuns,
    type Finding,
    type Marker,
} from '@encore/capture/changes';

type TimelineLaneProps = {
    markers: readonly Marker[];
    findings: readonly Finding[];
    /** The index of the last frame. */
    last: number;
};

/** Where the capture changes, over its slider: a bar for each stretch of changes, and one in orange for each finding. */
export default function TimelineLane({
    markers,
    findings,
    last,
}: TimelineLaneProps) {
    const bars = [
        ...findChangeRuns(markers).map((run) => ({ ...run, isFinding: false })),
        ...findings.map(({ startFrame, endFrame }) => ({
            start: startFrame,
            end: endFrame,
            isFinding: true,
        })),
    ];
    const toPercent = (frames: number) =>
        `${(100 * frames) / Math.max(last, 1)}%`;

    return (
        <div aria-hidden className="relative h-1.5">
            {bars.map(({ start, end, isFinding }, index) => (
                <span
                    key={index}
                    className={clsx(
                        'absolute inset-y-0 left-[min(var(--bar-start),calc(100%-0.1875rem))] w-(--bar-size) min-w-0.75 rounded-small bg-current',
                        isFinding ? 'text-warning' : 'text-subdued'
                    )}
                    style={{
                        '--bar-start': toPercent(start),
                        '--bar-size': toPercent(end - start),
                    }}
                />
            ))}
        </div>
    );
}
