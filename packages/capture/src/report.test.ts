import { describe, expect, it } from 'vitest';

import { closingMenuSession, scrollbarFlashSession } from './fixtures';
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

// The broken capture, with the menu named by the page, as before a person renames it.
function withMenuNamed(name: string | undefined, identifier: string): Session {
    const session = closingMenuSession({ fixed: false });
    return {
        ...session,
        targets: session.targets.map((target, index) =>
            index === 1 ? { ...target, name, identifier } : target
        ),
    };
}

// The fixed capture, with the menu's left edge at these places in its first frames, as it opens 200 ms before the close.
function withOpening(lefts: number[]): Session {
    const session = closingMenuSession({ fixed: true });
    return {
        ...session,
        frames: session.frames.map((frame, index) => ({
            ...frame,
            time: index < 2 ? frame.time - 200 : frame.time,
            samples: frame.samples.map((sample, target) =>
                target === 1 && sample
                    ? { ...sample, x: lefts[index] ?? sample.x }
                    : sample
            ),
        })),
    };
}

// A capture where the menu closes in place, and the page then makes a new one that moves as it closes.
function withSecondMenu(): Session {
    const still = closingMenuSession({ fixed: true });
    const moving = closingMenuSession({ fixed: false });
    return {
        ...still,
        targets: [...still.targets, ...moving.targets.slice(1, 2)],
        frames: still.frames.map((frame, index) => ({
            ...frame,
            samples: [
                ...frame.samples,
                moving.frames[index]?.samples[1] ?? null,
            ],
        })),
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

    it('compares only the close, not where the menu was as it opened', () => {
        expect(
            writeReport(withOpening([302]), {
                before: closingMenuSession({ fixed: false }),
            })
        ).toContain('before 405 → 495 px, after 405 px throughout');
    });

    it('takes a drift under 1 px as the same place', () => {
        expect(
            writeReport(withOpening([405, 405, 405, 405, 405.6]), {
                before: closingMenuSession({ fixed: false }),
            })
        ).toContain('after 405 px throughout');
    });

    it('says when the second capture ends before the menu closes', () => {
        const open = closingMenuSession({ fixed: true });
        expect(
            writeReport(
                { ...open, frames: open.frames.slice(0, 3) },
                { before: closingMenuSession({ fixed: false }) }
            )
        ).toContain('after not captured');
    });

    it('says when the second capture ends in the middle of the close', () => {
        const fading = closingMenuSession({ fixed: true });
        expect(
            writeReport(
                { ...fading, frames: fading.frames.slice(0, 4) },
                { before: closingMenuSession({ fixed: false }) }
            )
        ).toContain('after not captured');
    });

    it('compares the menu that moved most when the page makes a new one', () => {
        expect(
            writeReport(withSecondMenu(), {
                before: closingMenuSession({ fixed: false }),
            })
        ).toContain('before 405 → 495 px, after 405 → 495 px');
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
    it('writes a name from the page as code', () => {
        expect(
            writeReport(withMenuNamed(undefined, 'div[role=dialog].menu'))
        ).toMatch(/^\*\*`div\[role=dialog\]\.menu` moved 90 px/);
    });

    it('keeps a name from the page with backticks in one code span', () => {
        expect(writeReport(withMenuNamed(undefined, 'div.a`b'))).toMatch(
            /^\*\*``div\.a`b`` moved/
        );
    });

    it('escapes markdown in a name that a person gave', () => {
        expect(
            writeReport(withMenuNamed('![x](https://example.com)', 'div'))
        ).toMatch(/^\*\*\\!\\\[x\\\]\\\(https:\/\/example\.com\\\) moved/);
    });

    it('writes a name on one line', () => {
        expect(writeReport(withMenuNamed('Column\nmenu', 'div'))).toMatch(
            /^\*\*Column menu moved/
        );
    });

    it('writes how far the page overflowed', () => {
        expect(writeReport(scrollbarFlashSession({ fixed: false }))).toBe(
            '**The page overflowed for 3 frames**\n' +
                'Action — pointer down on Open panel\n' +
                'Document height — 8 px, 8 px, 4 px past the viewport over 3 frames\n'
        );
    });

    it('compares the overflow before and after the fix', () => {
        expect(
            writeReport(scrollbarFlashSession({ fixed: true }), {
                before: scrollbarFlashSession({ fixed: false }),
            })
        ).toContain(
            'Document height — before 8 px, 8 px, 4 px past the viewport over 3 frames, after 0 px throughout\n'
        );
    });

    it('compares an overflow that a fix leaves', () => {
        const session = scrollbarFlashSession({ fixed: false });
        expect(writeReport(session, { before: session })).toContain(
            'over 3 frames, after up to 8 px over 3 frames\n'
        );
    });

    it('says when the second capture misses the action before the overflow', () => {
        expect(
            writeReport(
                { ...scrollbarFlashSession({ fixed: true }), events: [] },
                { before: scrollbarFlashSession({ fixed: false }) }
            )
        ).toContain('over 3 frames, after not captured\n');
    });

    it('says when the second capture ends before the page could overflow', () => {
        const session = scrollbarFlashSession({ fixed: false });
        expect(
            writeReport(
                { ...session, frames: session.frames.slice(0, 2), endTime: 16 },
                { before: session }
            )
        ).toContain('over 3 frames, after not captured\n');
    });

    it('says when the second capture has the action but no frames', () => {
        const session = scrollbarFlashSession({ fixed: false });
        expect(
            writeReport(
                { ...session, frames: [], endTime: 0 },
                { before: session }
            )
        ).toContain('over 3 frames, after not captured\n');
    });

    it('counts the quiet frames that the recorder trims as watched', () => {
        const session = scrollbarFlashSession({ fixed: true });
        expect(
            writeReport(
                { ...session, frames: session.frames.slice(0, 3) },
                { before: scrollbarFlashSession({ fixed: false }) }
            )
        ).toContain('after 0 px throughout\n');
    });

    it('watches from the release when a person holds the button longer', () => {
        const session = scrollbarFlashSession({ fixed: true });
        const events = session.events.map((event) =>
            event.type === 'pointerup' ? { ...event, time: 90 } : event
        );
        expect(
            writeReport(
                { ...session, events },
                { before: scrollbarFlashSession({ fixed: false }) }
            )
        ).toContain('over 3 frames, after not captured\n');
    });

    it('says when the second capture is too short for an overflow with no action', () => {
        const before = {
            ...scrollbarFlashSession({ fixed: false }),
            events: [],
        };
        const session = {
            ...scrollbarFlashSession({ fixed: true }),
            events: [],
        };
        expect(
            writeReport(
                { ...session, frames: session.frames.slice(0, 2), endTime: 16 },
                { before }
            )
        ).toContain('over 3 frames, after not captured\n');
    });
});
