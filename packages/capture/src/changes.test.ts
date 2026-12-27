import { describe, expect, it } from 'vitest';

import {
    findChangeRuns,
    findFindings,
    findMarkers,
    trimQuiet,
} from './changes';
import { closingMenuSession, scrollbarFlashSession } from './fixtures';
import type { Session } from './session';

// A capture of one popup: its left edge and opacity in each frame, and `null` once it leaves the page.
function popupSession(
    xs: readonly (number | null)[],
    opacities: readonly number[],
    frameMs = 16
): Session {
    return {
        ...closingMenuSession({ fixed: true }),
        targets: [{ identifier: 'div[role=menu]', reason: 'popup' }],
        events: [],
        frames: xs.map((x, index) => ({
            time: index * frameMs,
            samples: [
                x === null
                    ? null
                    : {
                          x,
                          y: 76,
                          width: 184,
                          height: 132,
                          opacity: opacities[index] ?? 1,
                      },
            ],
            overflow: { x: 0, y: 0 },
            focus: null,
            readMs: 0.2,
        })),
    };
}

// A capture where the page overflows by these amounts in its frames, down the page.
function overflowSession(amounts: readonly number[], frameMs = 16): Session {
    const session = popupSession(Array(amounts.length).fill(405), [], frameMs);
    for (const [index, frame] of session.frames.entries())
        frame.overflow = { x: 0, y: amounts[index] ?? 0 };
    return session;
}

describe('findFindings', () => {
    it('finds a menu that moves 90 px while it fades out', () => {
        expect(findFindings(closingMenuSession({ fixed: false }))).toEqual([
            {
                kind: 'moved-while-closing',
                target: 1,
                edge: 'left',
                from: 405,
                to: 495,
                farthest: 495,
                startFrame: 1,
                endFrame: 9,
                opacityFrom: 1,
                opacityTo: 0,
            },
        ]);
    });

    it('finds nothing when the menu fades out where it was', () => {
        expect(findFindings(closingMenuSession({ fixed: true }))).toEqual([]);
    });

    it('finds nothing when the menu moves while fully open', () => {
        expect(
            findFindings(popupSession([405, 450, 495, 495, 495, null], []))
        ).toEqual([]);
    });

    it('finds a menu that jumps in the frame where its close starts', () => {
        const session = popupSession(
            [405, 405, 495, 495, 495, null],
            [1, 1, 1, 0.5, 0.1]
        );
        expect(findFindings(session)).toMatchObject([
            { from: 405, to: 495, startFrame: 1, endFrame: 4 },
        ]);
    });

    it('finds a jump a few frames before the fade shows on a 180 Hz screen', () => {
        const session = popupSession(
            [405, 405, 405, 405, 405, 495, 495, 495, 495, 495, null],
            [1, 1, 1, 1, 1, 1, 1, 1, 0.99, 0.97],
            5.5
        );
        expect(findFindings(session)).toMatchObject([{ from: 405, to: 495 }]);
    });

    it('finds a jump when a busy page shows the fade 25 ms later', () => {
        const session = popupSession(
            [640.3, 640.3, 731, 731, 731, 731, null],
            [1, 1, 1, 1, 0.91, 0.54]
        );
        const times = [115, 133, 189, 191, 214, 218, 233];
        for (const [index, frame] of session.frames.entries())
            frame.time = times[index] ?? 0;
        expect(findFindings(session)).toMatchObject([{ from: 640.3, to: 731 }]);
    });

    it('finds a jump when the page freezes for 168 ms as the fade starts', () => {
        const session = popupSession(
            [641, 641, 641, 731.6, 731.6, 731.6, null],
            [1, 1, 1, 1, 1, 0.92]
        );
        const times = [125, 140, 160, 174, 190, 358, 371];
        for (const [index, frame] of session.frames.entries())
            frame.time = times[index] ?? 0;
        expect(findFindings(session)).toMatchObject([{ from: 641, to: 731.6 }]);
    });

    it('finds nothing when the menu moves 100 ms before it fades out', () => {
        const session = popupSession(
            [405, 495, 495, 495, 495, 495, 495, 495, 495, null],
            [1, 1, 1, 1, 1, 1, 1, 0.5, 0.1]
        );
        expect(findFindings(session)).toEqual([]);
    });

    it('counts a move of 1.5 px while the menu fades out', () => {
        const session = popupSession([405, 405, 406.5, null], [1, 1, 0.5]);
        expect(findFindings(session)).toMatchObject([{ from: 405, to: 406.5 }]);
    });

    it('ignores a move of 1 px while the menu fades out', () => {
        expect(
            findFindings(popupSession([405, 405, 406, null], [1, 1, 0.5]))
        ).toEqual([]);
    });

    it('finds a move in the last frame before the menu leaves, with no fade', () => {
        expect(findFindings(popupSession([405, 405, 495, null], []))).toEqual([
            {
                kind: 'moved-while-closing',
                target: 0,
                edge: 'left',
                from: 405,
                to: 495,
                farthest: 495,
                startFrame: 1,
                endFrame: 2,
                opacityFrom: 1,
                opacityTo: 1,
            },
        ]);
    });

    it('finds a menu that jumps and comes back while it fades out', () => {
        const session = popupSession(
            [405, 405, 495, 495, 405, null],
            [1, 1, 0.8, 0.5, 0.1]
        );
        expect(findFindings(session)).toMatchObject([
            { edge: 'left', from: 405, to: 405, farthest: 495 },
        ]);
    });

    it('names the top edge when the menu moves more down than across', () => {
        const session = popupSession([405, 405, 406, null], [1, 1, 0.5]);
        const last = session.frames[2]?.samples[0];
        if (last) last.y = 120;
        expect(findFindings(session)).toMatchObject([
            { edge: 'top', from: 76, to: 120 },
        ]);
    });

    it('finds nothing when a disabled button dims and then moves', () => {
        const session = popupSession(
            [405, 405, 405, 705, 705],
            [1, 1, 0.5, 0.5, 0.5]
        );
        expect(findFindings(session)).toEqual([]);
    });

    it('finds nothing when a dimmed button leaves the page a second after it moves', () => {
        const session = popupSession(
            [405, 405, ...Array(60).fill(705), null],
            [1, 0.5, ...Array(60).fill(0.5)]
        );
        expect(findFindings(session)).toEqual([]);
    });

    it('finds nothing when a menu moves after it faded out', () => {
        const session = popupSession(
            [405, 405, 405, 405, 105, 105],
            [1, 1, 0.5, 0, 0, 0]
        );
        expect(findFindings(session)).toEqual([]);
    });

    it('finds a jump of a menu that stays in the page and opens again', () => {
        const session = popupSession(
            [405, 405, 495, 495, 405, 405, 405],
            [1, 1, 0.5, 0, 0, 0.5, 1]
        );
        expect(findFindings(session)).toMatchObject([
            { from: 405, to: 495, endFrame: 3 },
        ]);
    });
});

describe('findFindings of overflow', () => {
    it('finds a page that overflows for three frames', () => {
        expect(findFindings(scrollbarFlashSession({ fixed: false }))).toEqual([
            {
                kind: 'brief-overflow',
                axis: 'y',
                startFrame: 2,
                endFrame: 4,
                amounts: [8, 8, 4],
            },
        ]);
    });

    it('finds nothing when the page always fits', () => {
        expect(findFindings(scrollbarFlashSession({ fixed: true }))).toEqual(
            []
        );
    });

    it('finds an overflow of 9 frames', () => {
        expect(
            findFindings(overflowSession([0, ...Array(9).fill(8), 0]))
        ).toHaveLength(1);
    });

    it('takes an overflow of 10 frames as no flash', () => {
        expect(
            findFindings(overflowSession([0, ...Array(10).fill(8), 0]))
        ).toEqual([]);
    });

    it('finds a flash of 100 ms on a 180 Hz screen', () => {
        expect(
            findFindings(overflowSession([0, ...Array(18).fill(8), 0], 5.5))
        ).toHaveLength(1);
    });

    it('finds nothing when the page overflows from the first frame', () => {
        expect(findFindings(overflowSession([8, 8, 0, 0]))).toEqual([]);
    });

    it('finds nothing when the capture ends before the page fits', () => {
        expect(findFindings(overflowSession([0, 0, 8, 8]))).toEqual([]);
    });

    it('names the x axis when the page overflows across', () => {
        const session = overflowSession([0, 8, 0]);
        for (const frame of session.frames)
            frame.overflow = { x: frame.overflow.y, y: 0 };
        expect(findFindings(session)).toMatchObject([
            { axis: 'x', amounts: [8] },
        ]);
    });
});

describe('findMarkers', () => {
    it('marks each frame where the overflow of the page changes', () => {
        expect(findMarkers(scrollbarFlashSession({ fixed: false }))).toEqual(
            [2, 4, 5].map((frame) => ({
                frame,
                target: null,
                kind: 'overflowed',
            }))
        );
    });

    it('marks the frame where the menu leaves the page', () => {
        expect(findMarkers(closingMenuSession({ fixed: true }))).toContainEqual(
            {
                frame: 10,
                target: 1,
                kind: 'disappeared',
            }
        );
    });

    it('marks a fade and a move in the same frame', () => {
        const markers = findMarkers(closingMenuSession({ fixed: false }));
        expect(
            markers.filter(
                (marker) => marker.frame === 4 && marker.target === 1
            )
        ).toEqual([
            { frame: 4, target: 1, kind: 'moved' },
            { frame: 4, target: 1, kind: 'faded' },
        ]);
    });

    it('marks nothing in a capture where nothing changes', () => {
        expect(findMarkers(popupSession([405, 405, 405], []))).toEqual([]);
    });
});

describe('trimQuiet', () => {
    it('trims the quiet frames after the last change', () => {
        const session = closingMenuSession({ fixed: true });
        const last = session.frames.at(-1);
        if (!last) throw new Error('The fixture has frames.');
        const quiet = Array.from({ length: 30 }, (_, index) => ({
            ...last,
            time: last.time + (index + 1) * 16,
        }));
        expect(
            trimQuiet({ ...session, frames: [...session.frames, ...quiet] })
                .frames
        ).toHaveLength(12);
    });

    it('keeps the frames up to the last event when nothing changes after it', () => {
        const session = popupSession([405, 405, 405, 405, 405], []);
        session.events = [
            { time: 48, type: 'key', target: null, key: 'Escape' },
        ];
        expect(trimQuiet(session).frames).toHaveLength(5);
    });

    it('starts at an event that came before the first frame', () => {
        const session = popupSession([405, 405, 405], [], 16);
        for (const frame of session.frames) frame.time += 12;
        session.events = [
            { time: 5, type: 'key', target: null, key: 'Escape' },
        ];
        const trimmed = trimQuiet(session);
        expect([trimmed.events[0]?.time, trimmed.frames[0]?.time]).toEqual([
            0, 7,
        ]);
    });

    it('keeps a focus change after the last event', () => {
        const session = popupSession(Array(10).fill(405), []);
        for (const frame of session.frames.slice(6))
            frame.focus = 'button.move-right';
        expect(trimQuiet(session).frames).toHaveLength(8);
    });

    it('keeps an overflow change after the last event', () => {
        const session = popupSession(Array(10).fill(405), []);
        for (const frame of session.frames.slice(6))
            frame.overflow = { x: 0, y: 120 };
        expect(trimQuiet(session).frames).toHaveLength(8);
    });

    it('keeps a move of 0.5 px a frame', () => {
        const xs = Array.from(
            { length: 10 },
            (_, index) => 405 + Math.min(index, 6) / 2
        );
        expect(trimQuiet(popupSession(xs, [])).frames).toHaveLength(8);
    });

    it('keeps the frame before the first change after a pause of 200 ms', () => {
        const session = scrollbarFlashSession({ fixed: false });
        session.events = [];
        session.frames = [0, 120, 0, 0].map((y, index) => ({
            time: [0, 200, 216, 232][index] ?? 0,
            samples: [],
            overflow: { x: 0, y },
            focus: null,
            readMs: 0.2,
        }));
        expect(findFindings(trimQuiet(session))).toHaveLength(1);
    });

    it('starts 100 ms before the first event', () => {
        const session = popupSession(Array(100).fill(405), [], 10);
        session.events = [{ time: 500, type: 'pointerdown', target: 0 }];
        const trimmed = trimQuiet({ ...session, endTime: 990 });
        expect([
            trimmed.frames[0]?.time,
            trimmed.events[0]?.time,
            trimmed.endTime,
        ]).toEqual([0, 100, 590]);
    });

    it('starts before a change that comes with no event', () => {
        const xs = [...Array(50).fill(405), 495, 495];
        const { frames } = trimQuiet(popupSession(xs, [], 10));
        expect(frames.findIndex((frame) => frame.samples[0]?.x === 495)).toBe(
            10
        );
    });

    it('keeps how long a capture with no change ran', () => {
        const session = popupSession(Array(50).fill(405), [], 10);
        const trimmed = trimQuiet({ ...session, endTime: 490 });
        expect([trimmed.frames.length, trimmed.endTime]).toEqual([1, 490]);
    });

    it('keeps a capture with no frames', () => {
        expect(trimQuiet(popupSession([], [])).frames).toEqual([]);
    });
});

describe('findChangeRuns', () => {
    it('joins the changes of frames that follow each other', () => {
        const session = popupSession([405, 405, 410, 420, 420, 430, 430], []);
        expect(findChangeRuns(findMarkers(session))).toEqual([
            { start: 2, end: 3 },
            { start: 5, end: 5 },
        ]);
    });

    it('gives no runs when nothing changes', () => {
        expect(findChangeRuns([])).toEqual([]);
    });
});
