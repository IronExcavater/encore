import type { Marker } from '@encore/capture/changes';

/** A move of the frame cursor: one frame, or to the frame of the next or previous change. */
export type FrameStep =
    'previous-change' | 'previous-frame' | 'next-frame' | 'next-change';

/** The frame after a step, which stays inside the capture. */
export function stepFrame(
    markers: readonly Marker[],
    frameCount: number,
    frame: number,
    step: FrameStep
): number {
    const last = Math.max(frameCount - 1, 0);
    if (step === 'next-frame') return Math.min(frame + 1, last);
    if (step === 'previous-frame') return Math.max(frame - 1, 0);
    if (step === 'next-change')
        return markers.find((marker) => marker.frame > frame)?.frame ?? frame;
    return markers.findLast((marker) => marker.frame < frame)?.frame ?? 0;
}
