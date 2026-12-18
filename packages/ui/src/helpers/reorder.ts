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
 * The slot where a dragged item lands. `slots[current]` is the gap. The target moves to another slot only once the
 * point passes that slot's middle, on the side away from the gap, so a point that rests in a gap never moves it.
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
