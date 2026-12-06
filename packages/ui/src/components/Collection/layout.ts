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

function toLaneCount(value: number): number {
    return Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;
}

/** The number of lines that the virtualiser places: a line holds a lane count of items, and in masonry one item. */
export function countLines(
    itemCount: number,
    lanes: number,
    type: CollectionLayout['type']
): number {
    if (type === 'masonry') return itemCount;
    return Math.ceil(itemCount / lanes);
}
