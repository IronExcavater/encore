import type { Key } from 'react';

/** The size of an item along the flow when a layout sets none. */
const DEFAULT_ITEM_SIZE = 48;

/** The ways a Collection places its items. */
const LAYOUT_TYPES = ['list', 'grid', 'masonry'] as const;

/**
 * How a Collection places its items. It is JSON-safe, so a Home section can save it in settings.
 *
 * A list and a grid put a line of lanes at a time, so the items of a line line up. Masonry puts each item in its
 * shortest lane, for items of different sizes.
 */
export type CollectionLayout = {
    type?: (typeof LAYOUT_TYPES)[number] | undefined;
    /** The direction that the items flow and scroll in. */
    orientation?: 'vertical' | 'horizontal' | undefined;
    /** The number of lanes: columns when the items flow down, rows when they flow across. */
    lanes?: number | undefined;
    /** The smallest size of a lane, so the number of lanes follows the space. `lanes` wins when both are set. */
    minLaneSize?: number | undefined;
    /** The space between items, in pixels, along the flow and between lanes. */
    gap?: number | undefined;
    /** The size of an item along the flow, in pixels. A measured item uses it until it shows. */
    itemSize?: number | undefined;
    /**
     * The width of an item divided by its height, like 1 for a square cover. The item size then follows the size of a
     * lane, so an item keeps its shape in any width. Masonry measures its items, so it has no aspect ratio.
     */
    aspectRatio?: number | undefined;
    /** Measures each item as it shows, for items of different sizes. Masonry always measures. */
    measure?: boolean | undefined;
};

/** The number of lanes that a layout has in a cross size, like the width of a vertical list. */
export function resolveLanes(
    layout: CollectionLayout,
    crossSize: number
): number {
    const { lanes, minLaneSize = 0, gap = 0 } = layout;
    if (lanes !== undefined) return toLaneCount(lanes);
    if (!(minLaneSize > 0) || !(crossSize > 0)) return 1;
    return toLaneCount((crossSize + gap) / (minLaneSize + gap));
}

/** The size of an item along the flow. With an aspect ratio, it follows the size of a lane across the flow. */
export function resolveItemSize(
    layout: CollectionLayout,
    crossSize: number,
    lanes: number
): number {
    const {
        itemSize = DEFAULT_ITEM_SIZE,
        aspectRatio = 0,
        gap = 0,
        orientation,
    } = layout;
    const laneSize = (crossSize - (lanes - 1) * gap) / lanes;
    if (!(aspectRatio > 0) || !Number.isFinite(aspectRatio)) return itemSize;
    if (!(laneSize > 0) || !Number.isFinite(laneSize)) return itemSize;
    // A lane is a column down the flow and a row across it, so the ratio turns the other way across.
    const size =
        orientation === 'horizontal'
            ? laneSize * aspectRatio
            : laneSize / aspectRatio;
    return Math.round(size);
}

function toLaneCount(value: number): number {
    return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;
}

/** A row of a Collection: the header of a group, or a line of the items from `start` up to `end`. */
export type CollectionRow =
    | { type: 'header'; group: Key; start: number }
    | { type: 'line'; start: number; end: number };

/**
 * The rows that the virtualiser places: lines of up to a lane count of items, and a header before each group. `groups`
 * holds the group of each loaded item, so the items after it, like placeholders, stay in the last group.
 */
// ponytail: one pass over every item, which runs only when the items, the lanes or the groups change.
export function buildRows(
    count: number,
    lanes: number,
    groups: readonly Key[] = []
): CollectionRow[] {
    const rows: CollectionRow[] = [];
    let group: Key | undefined;
    let line: { type: 'line'; start: number; end: number } | undefined;
    for (let index = 0; index < count; index++) {
        const next = groups[index];
        if (next !== undefined && next !== group) {
            group = next;
            rows.push({ type: 'header', group: next, start: index });
            line = undefined;
        }
        if (!line || line.end - line.start >= lanes) {
            line = { type: 'line', start: index, end: index };
            rows.push(line);
        }
        line.end = index + 1;
    }
    return rows;
}

/**
 * The key of a row. A header, a line and a placeholder line each have a prefix of their own, so no two rows share a key,
 * whatever keys the items have. A line takes the key of its first item, so it stays the same element as items load.
 */
export function keyRow(row: CollectionRow, itemKey: Key | undefined): string {
    if (row.type === 'header') return `header:${String(row.group)}`;
    if (itemKey === undefined) return `placeholder:${row.start}`;
    return `item:${String(itemKey)}`;
}

/** The row of the line that holds an item, or the last row for an item past the end. */
export function findRow(rows: readonly CollectionRow[], index: number): number {
    let low = 0;
    let high = rows.length - 1;
    // A header and its first line start at one item, so the search takes the last row that starts at or before it.
    while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if ((rows[middle]?.start ?? 0) <= index) low = middle;
        else high = middle - 1;
    }
    return Math.max(0, low);
}

type PlaceholderInput = {
    /** The number of items that have loaded. */
    loaded: number;
    total?: number | undefined;
    hasMore: boolean;
    lanes: number;
    /** The size of the view along the flow, in pixels. */
    viewSize: number;
    itemSize: number;
    gap: number;
};

/** The number of placeholders after the loaded items: up to a known total, or one view when more can load. */
export function countPlaceholders({
    loaded,
    total,
    hasMore,
    lanes,
    viewSize,
    itemSize,
    gap,
}: PlaceholderInput): number {
    if (total !== undefined && Number.isFinite(total))
        return Math.max(0, Math.floor(total) - loaded);
    if (!hasMore) return 0;
    // A view with no size yet still gets one line, so the end of the items has something to show.
    const lines = Math.ceil(viewSize / (itemSize + gap));
    return Math.max(1, Number.isFinite(lines) ? lines : 1) * lanes;
}

/** Where masonry puts an item: its lane, and its start along the flow. */
export type MasonryPlace = { lane: number; start: number };

/**
 * Where TanStack's masonry puts each item when it lays out the items again: one item in each lane first, then each item
 * in the shortest lane, and on a tie in the lane whose last item came first.
 */
export function placeMasonry(
    sizes: readonly number[],
    lanes: number,
    gap: number
): MasonryPlace[] {
    const count = Math.max(1, lanes);
    const ends: number[] = [];
    const lasts: number[] = [];
    return sizes.map((size, index) => {
        const lane = index < count ? index : findShortest(ends, lasts);
        const start = index < count ? 0 : (ends[lane] ?? 0) + gap;
        ends[lane] = start + size;
        lasts[lane] = index;
        return { lane, start };
    });
}

function findShortest(ends: number[], lasts: number[]): number {
    let best = 0;
    ends.forEach((end, lane) => {
        const bestEnd = ends[best] ?? 0;
        const isFirst =
            end === bestEnd && (lasts[lane] ?? 0) < (lasts[best] ?? 0);
        if (end < bestEnd || isFirst) best = lane;
    });
    return best;
}
