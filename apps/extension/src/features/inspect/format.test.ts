import { describe, expect, it } from 'vitest';

import { closingMenuSession } from '@encore/capture/fixtures';

import { describeEvent, formatChange, formatValue } from './format';

describe('formatValue', () => {
    it('keeps no more digits than it was given', () => {
        expect(formatValue(495.546, 1)).toBe('495.5');
    });
});

describe('formatChange', () => {
    it('shows a move to the right with a plus sign', () => {
        expect(formatChange(90, 1)).toBe('+90');
    });

    it('shows a move to the left with a minus sign', () => {
        expect(formatChange(-90.04, 1)).toBe('-90');
    });

    it('shows nothing when the change rounds to zero', () => {
        expect(formatChange(0.004, 2)).toBeNull();
    });

    it('shows nothing when a small move to the left rounds to zero', () => {
        expect(formatChange(-0.004, 2)).toBeNull();
    });

    it('shows nothing at the first frame', () => {
        expect(formatChange(null, 1)).toBeNull();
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
