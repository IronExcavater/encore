import { describe, expect, it } from 'vitest';

import type { Marker } from '@encore/capture/changes';

import { stepFrame } from './stepFrame';

// A capture of 12 frames, where the menu moves at frame 3 and fades at frame 5.
const MARKERS: readonly Marker[] = [
    { frame: 3, target: 1, kind: 'moved' },
    { frame: 5, target: 1, kind: 'faded' },
];

describe('stepFrame', () => {
    it('goes to the next change', () => {
        expect(stepFrame(MARKERS, 12, 0, 'next-change')).toBe(3);
    });

    it('stays at the last change when no change follows', () => {
        expect(stepFrame(MARKERS, 12, 5, 'next-change')).toBe(5);
    });

    it('goes back to the change before', () => {
        expect(stepFrame(MARKERS, 12, 5, 'previous-change')).toBe(3);
    });

    it('goes back to the first frame when no change comes before', () => {
        expect(stepFrame(MARKERS, 12, 3, 'previous-change')).toBe(0);
    });

    it('goes to the next frame', () => {
        expect(stepFrame(MARKERS, 12, 4, 'next-frame')).toBe(5);
    });

    it('stops at the last frame', () => {
        expect(stepFrame(MARKERS, 12, 11, 'next-frame')).toBe(11);
    });

    it('stops at the first frame', () => {
        expect(stepFrame(MARKERS, 12, 0, 'previous-frame')).toBe(0);
    });

    it('stays at frame 0 in a capture with no frames', () => {
        expect(stepFrame([], 0, 0, 'next-frame')).toBe(0);
    });
});
