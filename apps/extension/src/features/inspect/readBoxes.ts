import type { OutlineBox } from '@encore/capture/overlay';
import { targetName, type Session } from '@encore/capture/session';

/** The box and name of each target that has a box in a frame, to outline over the page. */
export function readBoxes(session: Session, frame: number): OutlineBox[] {
    const samples = session.frames[frame]?.samples ?? [];
    return samples.flatMap((sample, index) => {
        const target = session.targets[index];
        if (sample === null || target === undefined) return [];
        const { x, y, width, height } = sample;
        return [{ x, y, width, height, label: targetName(target) }];
    });
}
