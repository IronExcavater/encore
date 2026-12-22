import { describe, expect, it } from 'vitest';

import { closingMenuSession } from '@encore/capture/fixtures';

import { describeCapture } from './describeCapture';

describe('describeCapture', () => {
    it('names the capture by its number, length and frames', () => {
        expect(describeCapture(closingMenuSession({ fixed: false }), 1)).toBe(
            'Capture 1 · 0.2 s · 12 frames'
        );
    });

    it('gives a capture with no frames a length of 0 s', () => {
        const session = { ...closingMenuSession({ fixed: false }), frames: [] };
        expect(describeCapture(session, 2)).toBe(
            'Capture 2 · 0.0 s · 0 frames'
        );
    });

    it('says frame for one frame', () => {
        const session = closingMenuSession({ fixed: false });
        expect(
            describeCapture(
                { ...session, frames: session.frames.slice(0, 1) },
                1
            )
        ).toBe('Capture 1 · 0.0 s · 1 frame');
    });
});
