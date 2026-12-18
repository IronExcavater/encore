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
    /** The least width of the first page, a piece of its name, which it keeps while the current page fits whole. */
    least: number;
};

/**
 * Finds how many pages go into the menu, so that the trail fits on one line. The pages after the first one fold first,
 * and the current page never folds. When nothing fits, the first page shrinks to a piece of its name, and it folds too
 * only when that piece would cut the current page. So a count of one more than the pages between means the first page
 * is folded too.
 */
export function countFolded({
    items,
    menu,
    gap,
    available,
    least,
}: TrailWidths): number {
    const current = items.at(-1);
    if (items.length < 2 || current === undefined) return 0;
    const between = items.length - 2;
    for (let folded = 0; folded <= between; folded++) {
        if (measureTrail(items, menu, gap, folded) <= available) return folded;
    }
    const menuSpace = between > 0 ? menu + gap : 0;
    if (least + gap + menuSpace + current <= available) return between;
    return between + 1;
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
