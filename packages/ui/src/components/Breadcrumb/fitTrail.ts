/** The widths that decide how much of a trail fits on one line, in pixels. */
export type TrailWidths = {
    /** The width of each item, separator included, from the top level to the current page. */
    items: readonly number[];
    /** The width of the item that holds the menu of folded pages. */
    menu: number;
    /** The space between two items. */
    gap: number;
    /** The width of the line. */
    available: number;
};

/**
 * Finds how many pages after the first one go into the menu, so that the trail fits on one line. The first page and
 * the current page always stay, so with no fit it folds every page between them.
 */
export function countFolded({
    items,
    menu,
    gap,
    available,
}: TrailWidths): number {
    const mostFolded = Math.max(items.length - 2, 0);
    for (let folded = 0; folded < mostFolded; folded++) {
        if (measureTrail(items, menu, gap, folded) <= available) return folded;
    }
    return mostFolded;
}

function measureTrail(
    items: readonly number[],
    menu: number,
    gap: number,
    folded: number
): number {
    const shown = items.filter((_, index) => index === 0 || index > folded);
    const widths = folded > 0 ? [...shown, menu] : shown;
    const total = widths.reduce((sum, width) => sum + width, 0);
    return total + gap * (widths.length - 1);
}
