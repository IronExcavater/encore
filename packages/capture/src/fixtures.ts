import type { Frame, Session, TargetSample } from './session';

const FRAME_MS = 16;
const ORIGIN = 'http://localhost:6006';

/** Rounds as the recorder does: boxes to 0.1 px and opacity to 0.01. */
function round(value: number, perUnit: number): number {
    return Math.round(value * perUnit) / perUnit;
}

function sample(
    x: number,
    y: number,
    width: number,
    height: number,
    opacity = 1
): TargetSample {
    return { x: round(x, 10), y, width, height, opacity: round(opacity, 100) };
}

/**
 * The capture of #217: a column menu closes after "Move right", and its column moves 90 px right. Broken, the menu
 * follows its trigger as it fades out; fixed, it fades out where it was. Targets: 0 the trigger, 1 the menu, 2 Move right.
 */
export function closingMenuSession({ fixed }: { fixed: boolean }): Session {
    const frames: Frame[] = [];
    for (let index = 0; index < 12; index++) {
        // The fade runs over frames 3 to 9, and the menu leaves the page at frame 10.
        const step = Math.min(Math.max(index - 2, 0), 7);
        const shift = fixed ? 0 : (90 * step) / 7;
        const gone = index >= 10;
        frames.push({
            time: index * FRAME_MS,
            samples: [
                sample(index >= 3 ? 495 : 405, 40, 90, 32),
                gone ? null : sample(405 + shift, 76, 184, 132, 1 - step / 7),
                gone ? null : sample(413 + shift, 84, 168, 32),
            ],
            overflow: { x: 0, y: 0 },
            focus: gone ? 'body' : 'button.move-right',
            readMs: 0.2,
        });
    }
    return {
        version: 1,
        origin: ORIGIN,
        startedAt: 0,
        viewport: { width: 1280, height: 720 },
        targets: [
            {
                identifier: 'button.column-options',
                name: 'Album options',
                reason: 'pointer',
            },
            {
                identifier: 'div[role=dialog].column-menu',
                name: 'Column menu',
                reason: 'popup',
            },
            {
                identifier: 'button.move-right',
                name: 'Move right',
                reason: 'pointer',
            },
        ],
        frames,
        events: [
            { time: 0, type: 'pointerdown', target: 0, x: 450, y: 56 },
            { time: 0, type: 'pointerup', target: 0, x: 450, y: 56 },
            { time: 32, type: 'pointerdown', target: 2, x: 497, y: 100 },
            { time: 32, type: 'pointerup', target: 2, x: 497, y: 100 },
        ],
        endTime: 11 * FRAME_MS,
        droppedTargets: 0,
    };
}

/** The capture of #207: "Open panel" makes the page taller than the viewport for three frames. Fixed, the page always fits. */
export function scrollbarFlashSession({ fixed }: { fixed: boolean }): Session {
    const amounts = [0, 0, 8, 8, 4, 0, 0];
    return {
        version: 1,
        origin: ORIGIN,
        startedAt: 0,
        viewport: { width: 1280, height: 720 },
        targets: [
            {
                identifier: 'button.open-panel',
                name: 'Open panel',
                reason: 'pointer',
            },
        ],
        frames: amounts.map((amount, index) => ({
            time: index * FRAME_MS,
            samples: [sample(16, 16, 120, 40)],
            overflow: { x: 0, y: fixed ? 0 : amount },
            focus: 'button.open-panel',
            readMs: 0.2,
        })),
        events: [
            { time: 16, type: 'pointerdown', target: 0, x: 40, y: 30 },
            { time: 24, type: 'pointerup', target: 0, x: 40, y: 30 },
        ],
        endTime: (amounts.length - 1) * FRAME_MS,
        droppedTargets: 0,
    };
}
