import { describe, expect, it } from 'vitest';

import { findFindings } from './changes';
import { closingMenuSession, scrollbarFlashSession } from './fixtures';
import { describeFinding, repeatsAction, writeReport } from './report';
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

// The capture with another identifier for its menu, as when a library gives each popup a new ID.
function withMenuId(session: Session, identifier: string): Session {
    return {
        ...session,
        targets: session.targets.map((target, index) =>
            index === 1 ? { reason: target.reason, identifier } : target
        ),
    };
}

// The capture where the menu jumps for one frame of its fade.
function withReturn(session: Session): Session {
    return {
        ...session,
        frames: session.frames.map((frame, index) =>
            index === 5
                ? {
                      ...frame,
                      samples: frame.samples.map((sample, target) =>
                          target === 1 && sample
                              ? { ...sample, x: 495 }
                              : sample
                      ),
                  }
                : frame
        ),
    };
}

// The capture where Escape closes the menu, in place of "Move right".
function withEscape(session: Session): Session {
    return {
        ...session,
        events: [
            ...session.events.slice(0, 2),
            { time: 32, type: 'key', target: 1, key: 'Escape' },
        ],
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

    it('writes a jump that comes back', () => {
        const session = withReturn(closingMenuSession({ fixed: true }));
        const report = writeReport(session);
        expect(report).toContain('**Column menu moved 90 px while closing**\n');
        expect(report).toContain(
            'left edge — 405 px → 495 px → 405 px over 2 frames'
        );
        expect(
            writeReport(closingMenuSession({ fixed: true }), {
                before: session,
            })
        ).toContain('before 405 → 495 → 405 px, after 405 px throughout\n');
    });

    it('uses a name that a person gave in the second capture', () => {
        const before = withMenuId(
            closingMenuSession({ fixed: false }),
            'div[role=dialog].column-menu'
        );
        const report = writeReport(closingMenuSession({ fixed: true }), {
            before,
        });
        expect(report).toContain('Column menu left edge — before 405');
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

    it('says when another action closes the menu in the second capture', () => {
        expect(
            writeReport(withEscape(closingMenuSession({ fixed: true })), {
                before: closingMenuSession({ fixed: false }),
            })
        ).toContain('before 405 → 495 px, after not captured\n');
    });

    it('finds the action of a close while the menu still drifts from its opening', () => {
        const session = closingMenuSession({ fixed: false });
        const before = {
            ...session,
            events: session.events.map((event) =>
                event.target === 2 ? { ...event, time: 40 } : event
            ),
            frames: session.frames.map((frame, index) => ({
                ...frame,
                samples: frame.samples.map((sample, target) =>
                    index < 2 && target === 1 && sample
                        ? { ...sample, x: 405.2 }
                        : sample
                ),
            })),
        };
        expect(
            writeReport(closingMenuSession({ fixed: true }), { before })
        ).toContain('after 405 px throughout\n');
    });

    it('compares a menu whose library gives it a new ID', () => {
        expect(
            writeReport(
                withMenuId(
                    closingMenuSession({ fixed: true }),
                    'div#base-ui-_r_c_[role=dialog].menu'
                ),
                {
                    before: withMenuId(
                        closingMenuSession({ fixed: false }),
                        'div#base-ui-_r_3_[role=dialog].menu'
                    ),
                }
            )
        ).toContain('before 405 → 495 px, after 405 px throughout\n');
    });

    it('keeps two menus with IDs of their own apart', () => {
        expect(
            writeReport(
                withMenuId(
                    closingMenuSession({ fixed: true }),
                    'div#menu-2[role=dialog]'
                ),
                {
                    before: withMenuId(
                        closingMenuSession({ fixed: false }),
                        'div#menu-1[role=dialog]'
                    ),
                }
            )
        ).toContain('after not captured\n');
    });

    it('compares two targets that a person gave the same name', () => {
        const after = closingMenuSession({ fixed: true });
        expect(
            writeReport(
                {
                    ...after,
                    targets: after.targets.map((target, index) =>
                        index === 1
                            ? { ...target, identifier: 'section.menu' }
                            : target
                    ),
                },
                { before: closingMenuSession({ fixed: false }) }
            )
        ).toContain('after 405 px throughout\n');
    });

    it('reports a move that only the second capture found', () => {
        expect(
            writeReport(closingMenuSession({ fixed: false }), {
                before: closingMenuSession({ fixed: true }),
            })
        ).toBe(
            '**Column menu moved 90 px while closing**\n' +
                'Only in the second capture\n' +
                'Action — pointer down on Album options, then Move right\n' +
                'Column menu left edge — 405 px → 495 px over 7 frames, opacity 1 → 0\n'
        );
    });

    it('reports an overflow that a fix for a move adds', () => {
        const session = closingMenuSession({ fixed: true });
        const report = writeReport(
            {
                ...session,
                frames: session.frames.map((frame, index) =>
                    index === 5 ? { ...frame, overflow: { x: 0, y: 8 } } : frame
                ),
            },
            { before: closingMenuSession({ fixed: false }) }
        );
        expect(report).toContain('after 405 px throughout\n');
        expect(report).toContain(
            '**The page overflowed for 1 frame**\nOnly in the second capture\n'
        );
    });

    it('writes a move that both captures have once', () => {
        const session = closingMenuSession({ fixed: false });
        expect(
            writeReport(session, { before: session }).match(/while closing/g)
        ).toHaveLength(1);
    });

    it('reports a move of the second capture after another action', () => {
        expect(
            writeReport(withEscape(closingMenuSession({ fixed: false })), {
                before: closingMenuSession({ fixed: false }),
            })
        ).toMatch(/after not captured\n[^]*Only in the second capture\n/);
    });
});

describe('repeatsAction', () => {
    const before = closingMenuSession({ fixed: false });

    it('is true when the second capture presses the same control', () => {
        expect(repeatsAction(closingMenuSession({ fixed: true }), before)).toBe(
            true
        );
    });

    it('is false when the second capture is of another control', () => {
        expect(
            repeatsAction(scrollbarFlashSession({ fixed: false }), before)
        ).toBe(false);
    });

    it('is true for two captures of one site with no actions', () => {
        const quiet = { ...before, events: [] };
        expect(repeatsAction(quiet, quiet)).toBe(true);
    });

    it('is false when the second capture is of another site', () => {
        const other = { ...before, origin: 'https://example.com' };
        expect(repeatsAction(other, before)).toBe(false);
    });

    it('is false for a capture with an action after one with none', () => {
        expect(repeatsAction(before, { ...before, events: [] })).toBe(false);
    });
});

describe('describeFinding', () => {
    it.each([
        [
            closingMenuSession({ fixed: false }),
            'Column menu moved 90 px while closing',
        ],
        [
            scrollbarFlashSession({ fixed: false }),
            'The page overflowed for 3 frames',
        ],
    ])('says what happened in one line', (session, title) => {
        const [finding] = findFindings(session);
        expect(finding && describeFinding(session, finding)).toBe(title);
    });

    it('writes a name from the page as it is', () => {
        const session = withMenuId(
            closingMenuSession({ fixed: false }),
            'div#a_b[role=dialog]'
        );
        const [finding] = findFindings(session);
        expect(finding && describeFinding(session, finding)).toBe(
            'div#a_b[role=dialog] moved 90 px while closing'
        );
    });
});
