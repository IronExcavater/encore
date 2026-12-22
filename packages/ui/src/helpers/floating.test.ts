import { describe, expect, it } from 'vitest';

import { createSteadyAnchor, fitsBeside } from './floating';

const GAP = 4;
const PADDING = 8;

it('finds no room beside a 200 px menu in a 360 px popup', () =>
    expect(
        fitsBeside({ left: 80, right: 280, width: 200 }, 360, GAP, PADDING)
    ).toBe(false));
it('finds room on the right of a menu at the left of a wide panel', () =>
    expect(
        fitsBeside({ left: 16, right: 216, width: 200 }, 800, GAP, PADDING)
    ).toBe(true));
it('finds room on the left of a menu at the right edge', () =>
    expect(
        fitsBeside({ left: 584, right: 784, width: 200 }, 800, GAP, PADDING)
    ).toBe(true));
it('finds room when the space is exactly the width and the gap', () =>
    expect(
        fitsBeside({ left: 16, right: 216, width: 200 }, 428, GAP, PADDING)
    ).toBe(true));
it('finds no room one pixel past the limit', () =>
    expect(
        fitsBeside({ left: 16, right: 216, width: 200 }, 427, GAP, PADDING)
    ).toBe(false));
it('finds no room in a viewport with no width', () =>
    expect(
        fitsBeside({ left: 0, right: 200, width: 200 }, 0, GAP, PADDING)
    ).toBe(false));
it('finds room on the right when only the right side counts', () =>
    expect(
        fitsBeside(
            { left: 16, right: 216, width: 200 },
            800,
            GAP,
            PADDING,
            'right'
        )
    ).toBe(true));
it('finds no room when only the right side counts and the room is on the left', () =>
    expect(
        fitsBeside(
            { left: 584, right: 784, width: 200 },
            800,
            GAP,
            PADDING,
            'right'
        )
    ).toBe(false));
it('finds no room when only the left side counts and the room is on the right', () =>
    expect(
        fitsBeside(
            { left: 16, right: 216, width: 200 },
            800,
            GAP,
            PADDING,
            'left'
        )
    ).toBe(false));

describe('createSteadyAnchor', () => {
    // A trigger that grows by 4px on each side when a pointer rests on it.
    const rests = { x: 100, y: 40, width: 120, height: 32 };
    const grows = { x: 96, y: 36, width: 128, height: 40 };

    it('keeps the place it read first when the trigger grows', () => {
        let rect = rests;
        const anchor = createSteadyAnchor(() => rect);
        anchor.getBoundingClientRect();
        rect = grows;
        expect(anchor.getBoundingClientRect()).toEqual(rests);
    });

    it('reads the place again after it forgets', () => {
        let rect = rests;
        const anchor = createSteadyAnchor(() => rect);
        anchor.getBoundingClientRect();
        rect = grows;
        anchor.forget();
        expect(anchor.getBoundingClientRect()).toEqual(grows);
    });

    it('follows the trigger while it is open when it is not steady', () => {
        let rect = rests;
        const anchor = createSteadyAnchor(
            () => rect,
            () => true
        );
        anchor.getBoundingClientRect();
        rect = grows;
        expect(anchor.getBoundingClientRect()).toEqual(grows);
    });

    it('keeps the place from before it closes when the trigger moves', () => {
        let rect = rests;
        const anchor = createSteadyAnchor(
            () => rect,
            () => true
        );
        anchor.getBoundingClientRect();
        anchor.changeOpen(false);
        rect = grows;
        expect(anchor.getBoundingClientRect()).toEqual(rests);
    });

    it('follows the trigger again after it forgets the hold', () => {
        let rect = rests;
        const anchor = createSteadyAnchor(
            () => rect,
            () => true
        );
        anchor.getBoundingClientRect();
        anchor.changeOpen(false);
        rect = grows;
        anchor.forget();
        expect(anchor.getBoundingClientRect()).toEqual(grows);
    });

    it('follows the trigger again when it opens before the close ends', () => {
        let rect = rests;
        const anchor = createSteadyAnchor(
            () => rect,
            () => true
        );
        anchor.getBoundingClientRect();
        anchor.changeOpen(false);
        anchor.changeOpen(true);
        rect = grows;
        expect(anchor.getBoundingClientRect()).toEqual(grows);
    });
});
