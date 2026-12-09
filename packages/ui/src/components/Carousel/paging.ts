/** Where a carousel is along its flow, in pixels, and the size of its items. */
export type CarouselView = {
    offset: number;
    maxOffset: number;
    viewSize: number;
    itemSize: number;
    gap: number;
};

/**
 * The pages of a carousel: how many there are, the one in view, and the distance from one to the next. A snap can rest
 * between two pages, so `isStart` and `isEnd` tell from the offset whether the view is at an end.
 */
export type CarouselPages = {
    count: number;
    current: number;
    size: number;
    isStart: boolean;
    isEnd: boolean;
};

/** The pages of a carousel. A page holds as many whole items as the view, and the last page ends at the end. */
export function findPages({
    offset,
    maxOffset,
    viewSize,
    itemSize,
    gap,
}: CarouselView): CarouselPages {
    const step = itemSize + gap;
    const perView =
        step > 0 && Number.isFinite(viewSize)
            ? Math.max(1, Math.floor((viewSize + gap) / step))
            : 1;
    const size = Math.max(1, perView * step);
    // A page within a pixel of the end is the end, as browsers round the scroll offset.
    const isScrollable = Number.isFinite(maxOffset) && maxOffset > 1;
    const count = isScrollable ? Math.ceil((maxOffset - 1) / size) + 1 : 1;
    const isStart = offset <= 1;
    const isEnd = offset >= maxOffset - 1;
    if (isEnd) return { count, current: count - 1, size, isStart, isEnd };
    // Only the end is the last page, so Next stays on while part of the last item is out of view.
    const current = Math.min(
        Math.max(0, count - 2),
        Math.max(0, Math.round(offset / size))
    );
    return { count, current, size, isStart, isEnd };
}

/** The offset that shows a page: its first item at the start, or the end for the last page. */
export function findPageOffset(
    page: number,
    pages: CarouselPages,
    maxOffset: number
): number {
    const clamped = Math.min(pages.count - 1, Math.max(0, page));
    return Math.min(maxOffset, clamped * pages.size);
}
