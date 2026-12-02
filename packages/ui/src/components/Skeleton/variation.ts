// A line with no text yet takes a width in this range, in percent of its box, so a list doesn't look like a grid.
const MIN_WIDTH = 40;
const MAX_WIDTH = 90;
// Each shimmer starts up to this share of a pass late, so neighbours don't move in lockstep.
const MAX_OFFSET = 0.25;

/** How one Skeleton differs from its neighbours. */
export type Variation = {
    /** The width of a line with no text yet, in percent of its box. */
    width: number;
    /** How late the shimmer starts, as a share of one pass. */
    offset: number;
};

/** The width and shimmer offset of a Skeleton, the same every time for one seed, like its `useId`. */
export function varySkeleton(seed: string): Variation {
    const hash = hashText(seed);
    // The two halves of the hash are independent, so the width and the offset don't follow each other.
    const widthShare = (hash & 0xffff) / 0x10000;
    const offsetShare = (hash >>> 16) / 0x10000;
    return {
        width: Math.round(MIN_WIDTH + widthShare * (MAX_WIDTH - MIN_WIDTH)),
        offset: Math.round(offsetShare * MAX_OFFSET * 100) / 100,
    };
}

// FNV-1a, then the murmur3 finaliser, so seeds that differ in one character land far apart.
function hashText(text: string): number {
    let hash = 0x811c9dc5;
    for (let index = 0; index < text.length; index++) {
        hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193);
    }
    hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
    hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
    return (hash ^ (hash >>> 16)) >>> 0;
}
