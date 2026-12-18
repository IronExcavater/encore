/** A box in flow coordinates: `start` and `size` along the flow, `crossStart` and `crossSize` across it. */
export type Slot = {
    start: number;
    size: number;
    crossStart: number;
    crossSize: number;
};

/** A point in flow coordinates. */
export type FlowPoint = { along: number; across: number };

/** The place of the item at `index` after the item at `from` moves to `to`. */
export function moveIndex(index: number, from: number, to: number): number {
    if (index === from) return to;
    if (from < to && index > from && index <= to) return index - 1;
    if (to < from && index >= to && index < from) return index + 1;
    return index;
}

/**
 * The slot where a dragged item lands. `slots[current]` is the gap. The target moves to a slot next to the gap only once
 * the point passes that slot's middle, on the side away from the gap, so a point that rests in a gap never moves it.
 */
export function findTarget(
    point: FlowPoint,
    slots: readonly Slot[],
    current: number
): number {
    const gap = slots[current];
    if (!gap) return current;
    const from = findCentre(gap);
    const target = slots.findIndex((slot, index) => {
        if (index === current || !isInside(point, slot)) return false;
        // Only the slot next to the gap can flip back, so a slot further away takes the target at once.
        if (!isNext(slot, gap)) return true;
        const centre = findCentre(slot);
        const passed =
            (point.along - centre.along) * (centre.along - from.along) +
            (point.across - centre.across) * (centre.across - from.across);
        return passed >= 0;
    });
    return target === -1 ? current : target;
}

function findCentre(slot: Slot): FlowPoint {
    return {
        along: slot.start + slot.size / 2,
        across: slot.crossStart + slot.crossSize / 2,
    };
}

function isInside(point: FlowPoint, slot: Slot): boolean {
    return (
        point.along >= slot.start &&
        point.along <= slot.start + slot.size &&
        point.across >= slot.crossStart &&
        point.across <= slot.crossStart + slot.crossSize
    );
}

// Two slots are next to each other when their centres are closer than their two sizes, along and across.
function isNext(slot: Slot, other: Slot): boolean {
    const a = findCentre(slot);
    const b = findCentre(other);
    return (
        Math.abs(a.along - b.along) < slot.size + other.size &&
        Math.abs(a.across - b.across) < slot.crossSize + other.crossSize
    );
}

/** The slots of a line of sizes, like table columns or rows, with the item at `from` moved to `to`. */
export function lineSlots(
    sizes: readonly number[],
    from: number,
    to: number
): Slot[] {
    const preview: number[] = [];
    sizes.forEach((size, index) => {
        preview[moveIndex(index, from, to)] = size;
    });
    let start = 0;
    return preview.map((size) => {
        const slot = { start, size, crossStart: 0, crossSize: 1 };
        start += size;
        return slot;
    });
}

/**
 * How far the item at `index` of a line of sizes slides while the item at `from` waits to drop at `to`. The items
 * between slide by the dragged size, and the dragged item slides past all of them.
 */
export function findShift(
    index: number,
    sizes: readonly number[],
    from: number,
    to: number
): number {
    if (index !== from) {
        return (moveIndex(index, from, to) - index) * (sizes[from] ?? 0);
    }
    const passed = sizes
        .slice(Math.min(from, to), Math.max(from, to) + 1)
        .reduce((sum, size) => sum + size, -(sizes[from] ?? 0));
    return to > from ? passed : -passed;
}
