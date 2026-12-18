import { describe, expect, it } from 'vitest';

import {
    findShift,
    findTarget,
    lineSlots,
    moveIndex,
    type Slot,
} from './reorder';

describe('moveIndex', () => {
    it('moves the dragged item to the landing place', () => {
        expect(moveIndex(1, 1, 4)).toBe(4);
    });
    it('moves the items between up by one when the item goes down', () => {
        expect(moveIndex(3, 1, 4)).toBe(2);
    });
    it('moves the items between down by one when the item goes up', () => {
        expect(moveIndex(2, 5, 1)).toBe(3);
    });
    it('keeps the items outside the move in place', () => {
        expect(moveIndex(0, 1, 4)).toBe(0);
        expect(moveIndex(6, 1, 4)).toBe(6);
    });
    it('keeps every item in place when the item lands where it was', () => {
        expect(moveIndex(3, 2, 2)).toBe(3);
    });
});

// Three 48px rows with a 4px gap in a 320px wide list.
const ROWS: Slot[] = [0, 52, 104].map((start) => ({
    start,
    size: 48,
    crossStart: 0,
    crossSize: 320,
}));

describe('findTarget', () => {
    it('keeps the target while the pointer rests in the gap', () => {
        expect(findTarget({ along: 70, across: 100 }, ROWS, 1)).toBe(1);
    });
    it('keeps the target before the pointer passes the middle of the next item', () => {
        expect(findTarget({ along: 110, across: 100 }, ROWS, 1)).toBe(1);
    });
    it('moves the target once the pointer passes the middle of the next item', () => {
        expect(findTarget({ along: 130, across: 100 }, ROWS, 1)).toBe(2);
    });
    it('moves the target back up past the middle of the item above', () => {
        expect(findTarget({ along: 20, across: 100 }, ROWS, 1)).toBe(0);
    });
    it('takes a slot past the next one as soon as the pointer is inside it', () => {
        expect(findTarget({ along: 110, across: 100 }, ROWS, 0)).toBe(2);
    });
    it('keeps the target when the pointer is outside every slot', () => {
        expect(findTarget({ along: 400, across: 100 }, ROWS, 1)).toBe(1);
    });
    it('moves across a line of a grid past the middle of the next cover', () => {
        // Three 100px covers in a line, with an 8px gap.
        const line: Slot[] = [0, 108, 216].map((crossStart) => ({
            start: 0,
            size: 100,
            crossStart,
            crossSize: 100,
        }));
        expect(findTarget({ along: 50, across: 150 }, line, 0)).toBe(0);
        expect(findTarget({ along: 50, across: 170 }, line, 0)).toBe(1);
    });
});

describe('lineSlots', () => {
    it('lays the sizes end to end with the dragged size at its target', () => {
        expect(
            lineSlots([160, 140, 120], 0, 2).map((slot) => [
                slot.start,
                slot.size,
            ])
        ).toEqual([
            [0, 140],
            [140, 120],
            [260, 160],
        ]);
    });

    it('keeps the order when the target is the start', () => {
        expect(lineSlots([40, 48], 1, 1).map((slot) => slot.start)).toEqual([
            0, 40,
        ]);
    });

    it('gives no slots for an empty line', () => {
        expect(lineSlots([], 0, 0)).toEqual([]);
    });
});

describe('findShift', () => {
    it('slides a column between the places back by the dragged width', () => {
        expect(findShift(1, [160, 140, 120], 0, 2)).toBe(-160);
    });

    it('slides a row between the places forward when the drag goes back', () => {
        expect(findShift(0, [40, 40, 48], 2, 0)).toBe(48);
    });

    it('leaves a column outside the two places where it is', () => {
        expect(findShift(3, [160, 140, 120, 104], 0, 2)).toBe(0);
    });

    it('moves the gap by the sizes that it passes', () => {
        expect(findShift(0, [160, 140, 120], 0, 2)).toBe(260);
    });

    it('moves the gap back by the sizes that it passes', () => {
        expect(findShift(2, [160, 140, 120], 2, 0)).toBe(-300);
    });
});
