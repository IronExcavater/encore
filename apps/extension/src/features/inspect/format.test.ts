import { describe, expect, it } from 'vitest';

import { closingMenuSession } from '@encore/capture/fixtures';

import { describeEvent, formatCell } from './format';

describe('formatCell', () => {
    it('shows the change since the frame before with its sign', () => {
        expect(formatCell(495, 90, 1)).toBe('495 (+90)');
    });

    it('shows a move to the left with a minus sign', () => {
        expect(formatCell(405, -90.04, 1)).toBe('405 (-90)');
    });

    it('shows only the value when the change rounds to zero', () => {
        expect(formatCell(0.5, 0.004, 2)).toBe('0.5');
    });

    it('shows only the value at the first frame', () => {
        expect(formatCell(495, null, 1)).toBe('495');
    });
});

describe('describeEvent', () => {
    it('names the pointer action and its target', () => {
        const session = closingMenuSession({ fixed: false });

        expect(
            describeEvent(
                { time: 32.4, type: 'pointerdown', target: 2 },
                session
            )
        ).toBe('+32 ms · Pointer down on Move right');
    });

    it('names the key of a key press', () => {
        const session = closingMenuSession({ fixed: false });

        expect(
            describeEvent(
                { time: 80, type: 'key', target: 1, key: 'Escape' },
                session
            )
        ).toBe('+80 ms · Escape key on Column menu');
    });

    it('leaves out the target of an event on no tracked target', () => {
        const session = closingMenuSession({ fixed: false });

        expect(
            describeEvent({ time: 0, type: 'pointerup', target: null }, session)
        ).toBe('+0 ms · Pointer up');
    });
});
