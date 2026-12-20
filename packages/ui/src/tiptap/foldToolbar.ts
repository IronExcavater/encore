/** A part of the toolbar, as the fold sees it. */
export type FoldPart = {
    /** Whether the part is a line between two groups of tools. */
    line: boolean;
    /** Whether the tool folds after the others, like Bold. */
    last: boolean;
};

/** The widths that decide how many tools fit on the toolbar's line, in pixels. */
export type ToolbarWidths = {
    /** The width of each part, in order. */
    parts: readonly number[];
    /** The width of the More button. */
    more: number;
    /** The space between two parts. */
    gap: number;
    /** The width of the line. */
    available: number;
};

/** The indexes of the tools in the order that they fold: from the end, and the tools marked last after the rest. */
export function foldOrder(parts: readonly FoldPart[]): number[] {
    const tools = parts
        .map((part, index) => ({ ...part, index }))
        .filter((part) => !part.line)
        .reverse();
    return [
        ...tools.filter((tool) => !tool.last),
        ...tools.filter((tool) => tool.last),
    ].map((tool) => tool.index);
}

/** The indexes of the parts that show when the tools in `hidden` don't. A line shows only between two shown tools. */
export function shownParts(
    parts: readonly FoldPart[],
    hidden: ReadonlySet<number>
): number[] {
    const shown: number[] = [];
    let line: number | null = null;
    parts.forEach((part, index) => {
        if (part.line) {
            if (shown.length > 0) line ??= index;
            return;
        }
        if (hidden.has(index)) return;
        if (line !== null) shown.push(line);
        line = null;
        shown.push(index);
    });
    return shown;
}

/** Finds how many tools fold into the More menu, in the order of `foldOrder`, so that the toolbar fits on its line. */
export function countFolded(
    parts: readonly FoldPart[],
    { parts: widths, more, gap, available }: ToolbarWidths
): number {
    const order = foldOrder(parts);
    for (let folded = 0; folded < order.length; folded++) {
        const shown = shownParts(parts, new Set(order.slice(0, folded)));
        const row = shown.map((index) => widths[index] ?? 0);
        if (folded > 0) row.push(more);
        const total = row.reduce((sum, width) => sum + width, 0);
        if (total + gap * Math.max(row.length - 1, 0) <= available) {
            return folded;
        }
    }
    return order.length;
}
