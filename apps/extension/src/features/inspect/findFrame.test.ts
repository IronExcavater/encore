import { describe, expect, it } from 'vitest';

import { findFindings, findMarkers } from '@encore/capture/changes';
import {
    closingMenuSession,
    scrollbarFlashSession,
} from '@encore/capture/fixtures';

import { findFindingFrame, findTimeFrame } from './findFrame';

describe('findFindingFrame', () => {
    it.each([
        ['the menu first moves', closingMenuSession({ fixed: false }), 3],
        [
            'the page first overflows',
            scrollbarFlashSession({ fixed: false }),
            2,
        ],
    ])('gives the frame where %s', (_name, session, frame) => {
        const [finding] = findFindings(session);
        expect(finding && findFindingFrame(findMarkers(session), finding)).toBe(
            frame
        );
    });
});

describe('findTimeFrame', () => {
    const session = closingMenuSession({ fixed: false });

    it('gives the first frame after an event', () => {
        expect(findTimeFrame(session, 20)).toBe(2);
    });

    it('gives the last frame for a time past the end', () => {
        expect(findTimeFrame(session, 10_000)).toBe(11);
    });

    it('gives 0 for a capture with no frames', () => {
        expect(findTimeFrame({ ...session, frames: [] }, 5)).toBe(0);
    });
});
