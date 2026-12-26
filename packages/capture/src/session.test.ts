import { describe, expect, it } from 'vitest';

import { parseSession, pruneFrames, targetName, type Session } from './session';

const EMPTY: Session = {
    version: 1,
    origin: 'http://localhost:6006',
    startedAt: 0,
    viewport: { width: 1280, height: 720 },
    targets: [],
    frames: [],
    events: [],
    endTime: 0,
    droppedTargets: 0,
};

describe('pruneFrames', () => {
    it('keeps only the frames from a time on', () => {
        const frames = [
            { time: 0 },
            { time: 4_200 },
            { time: 10_500 },
            { time: 14_100 },
        ];
        expect(pruneFrames(frames, 4_200).map((frame) => frame.time)).toEqual([
            4_200, 10_500, 14_100,
        ]);
    });

    it('keeps every frame when the time is before the first one', () => {
        expect(pruneFrames([{ time: 0 }, { time: 900 }], -9_100)).toHaveLength(
            2
        );
    });

    it('keeps nothing from an empty capture', () => {
        expect(pruneFrames([], 0)).toEqual([]);
    });
});

describe('parseSession', () => {
    it('reads a session that it wrote', () => {
        expect(parseSession(JSON.parse(JSON.stringify(EMPTY)))).toEqual(EMPTY);
    });

    it('rejects a session with a key that is not a named key', () => {
        expect(() =>
            parseSession({
                ...EMPTY,
                events: [{ time: 1, type: 'key', target: null, key: 'a' }],
            })
        ).toThrow();
    });
});

describe('targetName', () => {
    it('names a target by its new name when it has one', () => {
        expect(
            targetName({
                identifier: 'div[role=dialog]',
                name: 'Column menu',
                reason: 'popup',
            })
        ).toBe('Column menu');
    });

    it('names a target by its identifier when it has no new name', () => {
        expect(
            targetName({ identifier: 'div[role=dialog]', reason: 'popup' })
        ).toBe('div[role=dialog]');
    });
});
