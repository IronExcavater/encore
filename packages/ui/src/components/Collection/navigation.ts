/**
 * A move from the focused item, in the terms of the flow, so one set of rules serves both orientations.
 *
 * `back` and `forward` go to the line before or after, and `out` and `in` go to the lane before or after.
 */
export type CollectionMove =
    | 'back'
    | 'forward'
    | 'out'
    | 'in'
    | 'lineStart'
    | 'lineEnd'
    | 'first'
    | 'last'
    | 'pageBack'
    | 'pageForward';

/** Where an item of a masonry sits: its span along the flow, in pixels, and its lane. */
export type MasonryBox = { start: number; end: number; lane: number };

/**
 * The index that a move goes to in a list or a grid, where each line holds a lane count of items. A move past an edge
 * stays on the item, and a move to a short last line goes to its last item.
 */
export function moveInLines(
    index: number,
    move: CollectionMove,
    { count, lanes, page }: { count: number; lanes: number; page: number }
): number {
    const lane = index % lanes;
    const lineStart = index - lane;
    const lastLine = Math.floor((count - 1) / lanes);
    const lastInLane = Math.min(lastLine * lanes + lane, count - 1);
    switch (move) {
        case 'back':
            return index >= lanes ? index - lanes : index;
        case 'forward':
            return Math.min(index + lanes, lastInLane);
        case 'out':
            return lane > 0 ? index - 1 : index;
        case 'in':
            return lane < lanes - 1 && index + 1 < count ? index + 1 : index;
        case 'lineStart':
            return lineStart;
        case 'lineEnd':
            return Math.min(lineStart + lanes - 1, count - 1);
        case 'first':
            return 0;
        case 'last':
            return count - 1;
        case 'pageBack':
            return Math.max(index - lanes * page, lane);
        case 'pageForward':
            return Math.min(index + lanes * page, lastInLane);
    }
}

/**
 * The index that a move goes to in a masonry, by position: the next item in the same lane along the flow, and the
 * nearest item in the next lane across. `page` is the size of the view along the flow, in pixels.
 */
export function moveInMasonry(
    index: number,
    move: CollectionMove,
    {
        boxes,
        lanes,
        page,
    }: { boxes: readonly MasonryBox[]; lanes: number; page: number }
): number {
    const box = boxes[index];
    if (!box) return index;
    const middle = (box.start + box.end) / 2;
    switch (move) {
        case 'back':
            return findLast(boxes, index, (other) => other.lane === box.lane);
        case 'forward':
            return findNext(boxes, index, (other) => other.lane === box.lane);
        case 'out':
            return findNearest(boxes, box.lane - 1, middle) ?? index;
        case 'in':
            return findNearest(boxes, box.lane + 1, middle) ?? index;
        case 'lineStart':
            return findNearest(boxes, 0, middle) ?? index;
        case 'lineEnd':
            return findNearest(boxes, lanes - 1, middle) ?? index;
        case 'first':
            return 0;
        case 'last':
            return boxes.length - 1;
        case 'pageBack':
            return findNearest(boxes, box.lane, middle - page) ?? index;
        case 'pageForward':
            return findNearest(boxes, box.lane, middle + page) ?? index;
    }
}

function findLast(
    boxes: readonly MasonryBox[],
    index: number,
    matches: (box: MasonryBox) => boolean
): number {
    for (let other = index - 1; other >= 0; other--) {
        const box = boxes[other];
        if (box && matches(box)) return other;
    }
    return index;
}

function findNext(
    boxes: readonly MasonryBox[],
    index: number,
    matches: (box: MasonryBox) => boolean
): number {
    for (let other = index + 1; other < boxes.length; other++) {
        const box = boxes[other];
        if (box && matches(box)) return other;
    }
    return index;
}

// ponytail: a scan of every item, which is fast enough for a key press on ten thousand items.
function findNearest(
    boxes: readonly MasonryBox[],
    lane: number,
    position: number
): number | undefined {
    let nearest: number | undefined;
    let distance = Infinity;
    boxes.forEach((box, index) => {
        if (box.lane !== lane) return;
        const away = Math.max(box.start - position, position - box.end, 0);
        if (away >= distance) return;
        nearest = index;
        distance = away;
    });
    return nearest;
}
