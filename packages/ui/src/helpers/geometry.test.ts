import { describe, expect, it } from 'vitest';
import {
    findAxisRange,
    findNeighbour,
    findLowestStep,
    fitCorner,
    fitSize,
    keepsAspectRatio,
    mixSize,
    orderRatios,
} from './geometry';

describe('findAxisRange', () => {
    it('passes the limits of the other axis through the aspect ratios', () => {
        const limits = {
            minSize: { height: 100 },
            maxSize: { height: 200 },
            minAspectRatio: 1,
            maxAspectRatio: 2,
        };
        expect(findAxisRange('width', limits)).toEqual([100, 400]);
        // Without a ratio, a width limit does not limit the height.
        expect(findAxisRange('height', { maxSize: { width: 300 } })).toEqual([
            0,
            Infinity,
        ]);
    });
});

describe('fitSize', () => {
    it('keeps a size between the min and max size', () => {
        const limits = { minSize: { width: 100 }, maxSize: { height: 200 } };
        expect(fitSize({ width: 50, height: 300 }, 'width', limits)).toEqual({
            width: 100,
            height: 200,
        });
    });

    it('changes the other axis to keep the aspect ratio in range', () => {
        const limits = { minAspectRatio: 1, maxAspectRatio: 2 };
        const wide = { width: 500, height: 200 };
        expect(fitSize(wide, 'width', limits)).toEqual({
            width: 500,
            height: 250,
        });
        expect(fitSize(wide, 'height', limits)).toEqual({
            width: 400,
            height: 200,
        });
        expect(fitSize({ width: 100, height: 300 }, 'width', limits)).toEqual({
            width: 100,
            height: 100,
        });
    });

    it('stops the lead axis when the other axis cannot follow it', () => {
        const limits = {
            maxSize: { height: 300 },
            minAspectRatio: 1,
            maxAspectRatio: 1,
        };
        expect(fitSize({ width: 500, height: 200 }, 'width', limits)).toEqual({
            width: 300,
            height: 300,
        });
    });

    it('allows a size of 0 when no limit stops it', () => {
        expect(fitSize({ width: -20, height: 0 }, 'height', {})).toEqual({
            width: 0,
            height: 0,
        });
        expect(
            fitSize({ width: 0, height: 50 }, 'width', { maxAspectRatio: 2 })
        ).toEqual({ width: 0, height: 50 });
    });
});

describe('fitCorner', () => {
    const limits = { minAspectRatio: 1, maxAspectRatio: 2 };

    it('keeps a size inside the ratios as it is', () => {
        expect(fitCorner({ width: 300, height: 200 }, limits)).toEqual({
            width: 300,
            height: 200,
        });
    });

    it('moves a size that is too wide to the nearest size at the highest ratio', () => {
        expect(fitCorner({ width: 500, height: 200 }, limits)).toEqual({
            width: 480,
            height: 240,
        });
    });

    it('moves a size that is too tall to the nearest size at the lowest ratio', () => {
        expect(fitCorner({ width: 200, height: 300 }, limits)).toEqual({
            width: 250,
            height: 250,
        });
    });

    it('changes the size only a little when the pointer crosses the line of a fixed ratio', () => {
        const ratio = { minAspectRatio: 16 / 9, maxAspectRatio: 16 / 9 };
        const below = fitCorner({ width: 400, height: 226 }, ratio);
        const above = fitCorner({ width: 400, height: 224 }, ratio);
        expect(Math.abs(below.width - above.width)).toBeLessThan(2);
    });

    it('changes the size only a little when the pointer drags the height past zero', () => {
        const atZero = fitCorner({ width: 320, height: 0 }, limits);
        const pastZero = fitCorner({ width: 320, height: -1 }, limits);
        expect(atZero).toEqual({ width: 256, height: 128 });
        expect(Math.abs(atZero.width - pastZero.width)).toBeLessThan(1);
        expect(Math.abs(atZero.height - pastZero.height)).toBeLessThan(1);
    });

    it('keeps the size limits after the ratio', () => {
        const small = fitCorner(
            { width: 500, height: 200 },
            { ...limits, maxSize: { width: 400 } }
        );
        // The width stops at its maximum, and the height stays where the ratio put it, inside the range.
        expect(small).toEqual({ width: 400, height: 240 });
    });
});

describe('orderRatios', () => {
    it('swaps a lowest ratio that is above the highest one', () => {
        expect(orderRatios({ minAspectRatio: 2, maxAspectRatio: 1 })).toEqual({
            minAspectRatio: 1,
            maxAspectRatio: 2,
        });
    });

    it('keeps ratios that are in order', () => {
        const limits = { minAspectRatio: 1, maxAspectRatio: 2 };
        expect(orderRatios(limits)).toEqual(limits);
    });

    it('keeps a single ratio limit', () => {
        expect(orderRatios({ minAspectRatio: 1.5 })).toEqual({
            minAspectRatio: 1.5,
        });
    });
});

describe('keepsAspectRatio', () => {
    const wide = { minAspectRatio: 16 / 9, maxAspectRatio: 16 / 9 };

    it('keeps a box that is exactly on its ratio', () => {
        expect(keepsAspectRatio({ width: 320, height: 180 }, wide)).toBe(true);
    });

    it('breaks the ratio by half a pixel of height', () => {
        expect(keepsAspectRatio({ width: 320, height: 180.5 }, wide)).toBe(
            false
        );
    });

    it('keeps any size when there is no ratio', () => {
        expect(keepsAspectRatio({ width: 74, height: 236 }, {})).toBe(true);
    });

    it('breaks a highest ratio when the height is zero', () => {
        expect(
            keepsAspectRatio({ width: 320, height: 0 }, { maxAspectRatio: 2 })
        ).toBe(false);
    });
});

describe('mixSize', () => {
    const from = { width: 120, height: 68 };
    const to = { width: 320, height: 180 };

    it('gives the first size at step 0', () => {
        expect(mixSize(from, to, 0)).toEqual(from);
    });

    it('gives the second size at step 1', () => {
        expect(mixSize(from, to, 1)).toEqual(to);
    });

    it('gives the size halfway at step 0.5', () => {
        expect(mixSize(from, to, 0.5)).toEqual({ width: 220, height: 124 });
    });
});

describe('findLowestStep', () => {
    it('finds the lowest step that passes, to 1/256 of the range', () => {
        const step = findLowestStep((value) => value >= 0.3);
        expect(step).toBeGreaterThanOrEqual(0.3);
        expect(step - 0.3).toBeLessThanOrEqual(1 / 256);
    });

    it('gives 1 when only the last step passes', () => {
        expect(findLowestStep((value) => value >= 1)).toBe(1);
    });
});

describe('findNeighbour', () => {
    // A menu 320 wide: a strip of three 40 × 32 actions, then two rows, each with a 32 wide action at its end.
    const strip = [
        { left: 4, top: 4, right: 44, bottom: 36 },
        { left: 48, top: 4, right: 88, bottom: 36 },
        { left: 92, top: 4, right: 132, bottom: 36 },
    ];
    const chill = { left: 4, top: 40, right: 280, bottom: 68 };
    const openChill = { left: 284, top: 40, right: 316, bottom: 68 };
    const focus = { left: 4, top: 68, right: 280, bottom: 96 };
    const openFocus = { left: 284, top: 68, right: 316, bottom: 96 };
    const boxes = [...strip, chill, openChill, focus, openFocus];

    it('moves right along the strip', () => {
        expect(findNeighbour(strip[0]!, boxes, 'right')).toBe(1);
    });

    it('finds nothing past the last action in a direction', () => {
        expect(findNeighbour(strip[2]!, strip, 'right')).toBe(-1);
    });

    it('moves down from the strip to the first row', () => {
        expect(findNeighbour(strip[1]!, boxes, 'bottom')).toBe(3);
    });

    it('keeps to the column of actions when it moves down', () => {
        expect(findNeighbour(openChill, boxes, 'bottom')).toBe(6);
    });

    it('moves right from a row to its own action', () => {
        expect(findNeighbour(focus, boxes, 'right')).toBe(6);
    });

    it('finds nothing above the strip', () => {
        expect(findNeighbour(strip[0]!, boxes, 'top')).toBe(-1);
    });

    it('picks the nearest box in line when no box overlaps', () => {
        const below = [
            { left: 200, top: 100, right: 240, bottom: 130 },
            { left: 60, top: 140, right: 100, bottom: 170 },
        ];
        expect(findNeighbour(strip[0]!, below, 'bottom')).toBe(1);
    });

    it('finds nothing in an empty list', () => {
        expect(findNeighbour(chill, [], 'bottom')).toBe(-1);
    });
});
