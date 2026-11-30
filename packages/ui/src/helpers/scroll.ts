// Chromium pages by the same part of the viewport, so a little of the last page stays in view.
const PAGE_FRACTION = 0.875;

/** The scroll offset one page further in `direction`, kept between the start and the end of the content. */
export function pageScroll(
    scroll: number,
    viewport: number,
    content: number,
    direction: -1 | 1
): number {
    const end = Math.max(content - viewport, 0);
    const next = scroll + direction * viewport * PAGE_FRACTION;
    return Math.min(Math.max(next, 0), end);
}

/** Which way a press on a scrollbar's track pages: back before the thumb, on after it, and not at all on it. */
export function findPageDirection(
    pointer: number,
    thumbStart: number,
    thumbEnd: number
): -1 | 0 | 1 {
    if (pointer < thumbStart) return -1;
    if (pointer > thumbEnd) return 1;
    return 0;
}
