import { describe, expect, it } from 'vitest';
import { toPercent, toSegments } from './percent';

describe('toPercent', () => {
    it('places a value along the range', () => {
        expect(toPercent(72, 0, 225)).toBe(32);
    });

    it('places the minimum at the start', () => {
        expect(toPercent(60, 60, 180)).toBe(0);
    });

    it('places the maximum at the end', () => {
        expect(toPercent(180, 60, 180)).toBe(100);
    });

    it('keeps a value past the maximum at the end', () => {
        expect(toPercent(181, 60, 180)).toBe(100);
    });

    it('keeps a value below the minimum at the start', () => {
        expect(toPercent(-5, 0, 100)).toBe(0);
    });

    it('places everything at the start of an empty range', () => {
        expect(toPercent(50, 100, 100)).toBe(0);
    });

    it('places a missing value at the start', () => {
        expect(toPercent(NaN, 0, 100)).toBe(0);
    });
});

describe('toSegments', () => {
    it('makes one segment when there are no marks', () => {
        expect(toSegments([], [72], 0, 225)).toEqual([
            { start: 0, end: 100, fillStart: 0, fillEnd: 32 },
        ]);
    });

    it('splits the track at each mark between the ends', () => {
        const segments = toSegments([60, 90, 120, 150, 180], [100], 60, 180);
        expect(segments.map(({ start, end }) => [start, end])).toEqual([
            [0, 25],
            [25, 50],
            [50, 75],
            [75, 100],
        ]);
    });

    it('fills each segment that the value passes', () => {
        const segments = toSegments([90, 120, 150], [135], 60, 180);
        expect(segments.map(({ fillEnd }) => fillEnd)).toEqual([
            100, 100, 50, 0,
        ]);
    });

    it('fills a range only between its two thumbs', () => {
        const segments = toSegments([90, 120, 150], [90, 135], 60, 180);
        expect(
            segments.map(({ fillStart, fillEnd }) => [fillStart, fillEnd])
        ).toEqual([
            [100, 100],
            [0, 100],
            [0, 50],
            [0, 0],
        ]);
    });

    it('ignores a mark outside the range or given twice', () => {
        const segments = toSegments([150, 90, 90, 200, 0], [100], 60, 180);
        expect(segments.map(({ start, end }) => [start, end])).toEqual([
            [0, 25],
            [25, 75],
            [75, 100],
        ]);
    });
});
