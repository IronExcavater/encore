import { describe, expect, it } from 'vitest';

import { closingMenuSession } from './fixtures';
import { writeReport } from './report';
import type { Session } from './session';

// The fixed capture with no menu, as when a second capture misses the popup.
function withoutMenu(session: Session): Session {
    return {
        ...session,
        targets: session.targets.filter((_, index) => index !== 1),
        frames: session.frames.map((frame) => ({
            ...frame,
            samples: frame.samples.filter((_, index) => index !== 1),
        })),
        events: session.events.map((event) =>
            event.target === 2 ? { ...event, target: 1 } : event
        ),
    };
}

describe('writeReport', () => {
    it('writes what moved while the menu closed', () => {
        expect(
            writeReport(closingMenuSession({ fixed: false }), {
                expected: 'fade out at the original position',
            })
        ).toBe(
            '**Column menu moved 90 px while closing**\n' +
                'Action — pointer down on Album options, then Move right\n' +
                'Column menu left edge — 405 px → 495 px over 7 frames, opacity 1 → 0\n' +
                'Expected behaviour — fade out at the original position\n'
        );
    });

    it('compares the menu before and after the fix', () => {
        expect(
            writeReport(closingMenuSession({ fixed: true }), {
                before: closingMenuSession({ fixed: false }),
                expected: 'fade out at the original position',
            })
        ).toBe(
            '**Column menu moved 90 px while closing**\n' +
                'Action — pointer down on Album options, then Move right\n' +
                'Column menu left edge — before 405 → 495 px, after 405 px throughout\n' +
                'Expected behaviour — fade out at the original position\n'
        );
    });

    it('leaves out the expected behaviour when it is empty', () => {
        expect(
            writeReport(closingMenuSession({ fixed: false }), { expected: '' })
        ).not.toContain('Expected behaviour');
    });

    it('says when nothing moved', () => {
        expect(writeReport(closingMenuSession({ fixed: true }))).toBe(
            'No findings in 12 frames over 0.2 s.\n'
        );
    });

    it('writes a report for a capture with no frames', () => {
        const empty = {
            ...closingMenuSession({ fixed: true }),
            frames: [],
            events: [],
        };

        expect(writeReport(empty)).toBe('No findings in 0 frames over 0 s.\n');
    });

    it('says when the target is not in the second capture', () => {
        expect(
            writeReport(withoutMenu(closingMenuSession({ fixed: true })), {
                before: closingMenuSession({ fixed: false }),
            })
        ).toContain(
            'Column menu left edge — before 405 → 495 px, after not captured\n'
        );
    });
});
