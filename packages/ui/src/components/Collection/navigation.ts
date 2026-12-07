import { findRow, type CollectionRow } from './layout';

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
 * The index that a move goes to in a list or a grid, where each line holds up to a lane count of items and a group
 * starts a new line. A move past an edge stays on the item, a move to a short line goes to its last item, and a move
 * never passes the last of the `count` loaded items.
 */
export function moveInLines(
    index: number,
    move: CollectionMove,
    {
        rows,
        count,
        page,
    }: { rows: readonly CollectionRow[]; count: number; page: number }
): number {
    // ponytail: a filter of every row on each key press, which is fast enough for ten thousand items.
    const lines = rows.filter((row) => row.type === 'line');
    const at = findRow(lines, index);
    const line = lines[at];
    if (!line) return index;
    const lane = index - line.start;
    const inLine = (other: number) => {
        const target = lines[Math.min(Math.max(other, 0), lines.length - 1)];
        return target ? Math.min(target.start + lane, target.end - 1) : index;
    };
    const targets: Record<CollectionMove, number> = {
        back: inLine(at - 1),
        forward: inLine(at + 1),
        out: lane > 0 ? index - 1 : index,
        in: index + 1 < line.end ? index + 1 : index,
        lineStart: line.start,
        lineEnd: line.end - 1,
        first: 0,
        last: count - 1,
        pageBack: inLine(at - page),
        pageForward: inLine(at + page),
    };
    return Math.max(0, Math.min(targets[move], count - 1));
}

/** The lines that a page key moves: the lines in view less one, so a line of the last page stays in view. */
export function countPageLines(
    rows: readonly CollectionRow[],
    start: number,
    end: number
): number {
    // A header takes no focus, so only the lines count toward a page.
    const lines = rows
        .slice(start, end + 1)
        .filter((row) => row.type === 'line').length;
    return Math.max(1, lines - 1);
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
