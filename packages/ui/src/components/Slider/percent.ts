/** Where a value sits along a range, from 0 at the minimum to 100 at the maximum. A value outside the range stays at an end. */
export function toPercent(value: number, min: number, max: number): number {
    if (!(max > min) || Number.isNaN(value)) return 0;
    const share = (value - min) / (max - min);
    return Math.min(Math.max(share, 0), 1) * 100;
}

/** A piece of the track between two marks, with the part that the value fills, as percents of that piece. */
export type Segment = {
    start: number;
    end: number;
    fillStart: number;
    fillEnd: number;
};

// The share of a segment that a point along the track passes, from 0 to 100.
function toShare(point: number, start: number, end: number): number {
    return Math.min(Math.max((point - start) / (end - start), 0), 1) * 100;
}

/** Splits the track at each mark between its ends. One thumb fills from the start, and two fill between them. */
export function toSegments(
    marks: readonly number[],
    values: readonly number[],
    min: number,
    max: number
): Segment[] {
    const inner = marks
        .map((mark) => toPercent(mark, min, max))
        .filter((point) => point > 0 && point < 100);
    const edges = [...new Set([0, ...inner, 100])].sort((a, b) => a - b);
    const low = values.length > 1 ? toPercent(values[0] ?? min, min, max) : 0;
    const high = toPercent(values.at(-1) ?? min, min, max);

    return edges.slice(1).map((end, index) => {
        const start = edges[index] ?? 0;
        return {
            start,
            end,
            fillStart: toShare(low, start, end),
            fillEnd: toShare(high, start, end),
        };
    });
}
