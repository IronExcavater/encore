import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type FocusEvent,
    type Key,
    type ReactNode,
} from 'react';
import {
    defaultRangeExtractor,
    useVirtualizer,
    useWindowVirtualizer,
    type Range,
    type VirtualItem,
} from '@tanstack/react-virtual';
import clsx from 'clsx';

import ScrollArea from '../ScrollArea/ScrollArea';
import { countLines, resolveLanes, type CollectionLayout } from './layout';

export type { CollectionLayout };

// Lines past each end of the view stay rendered, so a fast scroll shows no gap.
const OVERSCAN = 4;
const DEFAULT_ITEM_SIZE = 48;
const FOCUSABLE =
    'a[href], button, input, select, textarea, [contenteditable], [tabindex]:not([tabindex="-1"])';

export type CollectionProps<Item> = Omit<
    ComponentProps<'div'>,
    'children' | 'ref'
> & {
    /** The items, in flow order. */
    items: readonly Item[];
    /** A key that stays with an item when the items change, like its ID. Keep the function stable, as a new one measures every item again. */
    getKey: (item: Item, index: number) => Key;
    /** The content of one item. */
    renderItem: (item: Item, index: number) => ReactNode;
    /** How the items are placed. It is JSON-safe, so it can be saved in settings. */
    layout?: CollectionLayout | undefined;
    /** What scrolls: the collection, which then needs a size, or the page around it. A horizontal collection always needs a height. */
    scroller?: 'own' | 'page';
};

/**
 * Shows a long list, grid or masonry of items, and renders only the items in view, on TanStack Virtual. The items
 * flow down or across in lanes, and a change of lanes keeps the first item in view where it was.
 */
export default function Collection<Item>({
    items,
    getKey,
    renderItem,
    layout = {},
    scroller = 'own',
    className,
    style,
    'aria-label': label,
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
    ...props
}: CollectionProps<Item>) {
    // The name belongs to the list role, and every other native prop goes to the root.
    const {
        type = 'list',
        orientation = 'vertical',
        gap = 0,
        itemSize = DEFAULT_ITEM_SIZE,
    } = layout;
    const isHorizontal = orientation === 'horizontal';
    const isPage = scroller === 'page';
    const isMasonry = type === 'masonry';
    const isMeasured = isMasonry || layout.measure === true;
    const listRef = useRef<HTMLDivElement>(null);
    const viewportRef = useRef<HTMLDivElement>(null);
    const [crossSize, setCrossSize] = useState(0);
    const [scrollMargin, setScrollMargin] = useState(0);
    const lanes = resolveLanes(layout, crossSize);
    // The item that holds focus stays rendered out of view, so a scroll never drops focus to the page.
    const focused = useRef<FocusedItem | null>(null);

    // A line keeps the key of its first item, so it stays the same element as items load.
    // TanStack rebuilds every measurement when this function changes, so it keeps one identity between scrolls.
    const getLineKey = useCallback(
        (line: number): Key => {
            const index = isMasonry ? line : line * lanes;
            const item = items[index];
            return item === undefined ? line : getKey(item, index);
        },
        [items, getKey, lanes, isMasonry]
    );
    const options = {
        count: countLines(items.length, lanes, type),
        estimateSize: () => itemSize,
        gap,
        horizontal: isHorizontal,
        overscan: OVERSCAN,
        lanes: isMasonry ? lanes : 1,
        // Masonry puts an item in a lane after it measures the item, so the item goes to the shortest lane.
        laneAssignmentMode: 'measured' as const,
        getItemKey: getLineKey,
        rangeExtractor: (range: Range) => {
            const indexes = defaultRangeExtractor(range);
            const item = findFocused(focused.current, items, getKey);
            if (item === -1) return indexes;
            const kept = isMasonry ? item : Math.floor(item / lanes);
            if (kept >= range.count || indexes.includes(kept)) return indexes;
            return [...indexes, kept].sort((a, b) => a - b);
        },
    };
    // Both hooks always run, as React needs, and only the one for the scroller listens.
    const ownVirtualizer = useVirtualizer({
        ...options,
        enabled: !isPage,
        getScrollElement: () => viewportRef.current,
    });
    const pageVirtualizer = useWindowVirtualizer({
        ...options,
        enabled: isPage,
        scrollMargin,
    });
    const virtualizer = isPage ? pageVirtualizer : ownVirtualizer;

    // The lanes follow the space across the flow, which a horizontal own scroller gets from its viewport.
    useLayoutEffect(() => {
        const target =
            isHorizontal && !isPage ? viewportRef.current : listRef.current;
        if (!target) return;
        const read = () =>
            setCrossSize(
                isHorizontal ? target.clientHeight : target.clientWidth
            );
        read();
        const observer = new ResizeObserver(read);
        observer.observe(target);
        return () => observer.disconnect();
    }, [isHorizontal, isPage]);

    // The page virtualiser counts from the top of the page, so it needs the distance to the list.
    useLayoutEffect(() => {
        const list = listRef.current;
        if (!isPage || !list) return;
        const read = () => {
            const rect = list.getBoundingClientRect();
            setScrollMargin(
                isHorizontal
                    ? rect.left + window.scrollX
                    : rect.top + window.scrollY
            );
        };
        read();
        // ponytail: this misses a change above the list that keeps the page size, so observe that content if it matters.
        const observer = new ResizeObserver(read);
        observer.observe(document.documentElement);
        return () => observer.disconnect();
    }, [isPage, isHorizontal]);

    // The scroll handler reads the latest lanes, so a lane change can find the item that it showed.
    const latest = useRef({ lanes, isMasonry });
    useLayoutEffect(() => {
        latest.current = { lanes, isMasonry };
    });
    const anchor = useRef(0);
    useEffect(() => {
        const viewport = viewportRef.current;
        const target = isPage ? window : viewport;
        if (!target) return;
        const remember = () => {
            // An anchor below or above the window would pull the page back to this list on a resize.
            if (isPage && !isInView(listRef.current, isHorizontal)) {
                anchor.current = 0;
                return;
            }
            const offset = readOffset(viewport, isPage, isHorizontal);
            const line = virtualizer.getVirtualItemForOffset(offset);
            if (!line) return;
            anchor.current = latest.current.isMasonry
                ? line.index
                : line.index * latest.current.lanes;
        };
        target.addEventListener('scroll', remember, { passive: true });
        return () => target.removeEventListener('scroll', remember);
    }, [virtualizer, isPage, isHorizontal]);

    // A new layout moves every line, so the view goes back to the first item that it showed.
    // TanStack keeps old sizes when estimateSize, the axis or the measure mode changes, so every layout value clears them.
    const layoutKey = `${JSON.stringify(layout)} ${lanes}`;
    const shownLayout = useRef(layoutKey);
    useLayoutEffect(() => {
        if (shownLayout.current === layoutKey) return;
        shownLayout.current = layoutKey;
        virtualizer.measure();
        // A moved element keeps its size, so its observer stays quiet, and this effect measures each one.
        if (isMeasured) {
            const mounted =
                listRef.current?.querySelectorAll<HTMLElement>(
                    ':scope > [data-index]'
                ) ?? [];
            mounted.forEach(virtualizer.measureElement);
        }
        if (anchor.current === 0) return;
        const line = isMasonry
            ? anchor.current
            : Math.floor(anchor.current / lanes);
        virtualizer.scrollToIndex(line, { align: 'start' });
    }, [layoutKey, lanes, isMasonry, isMeasured, virtualizer]);

    // New items, lanes or a layout type can move the focused item, so focus goes back to it.
    // ponytail: it runs after each render, and it returns at once unless the kept item has lost focus.
    useLayoutEffect(() => {
        const kept = focused.current;
        const list = listRef.current;
        if (!kept || !list || list.contains(document.activeElement)) return;
        const index = findFocused(kept, items, getKey);
        const next = items[index];
        if (next === undefined) {
            focused.current = null;
            return;
        }
        focused.current = { ...kept, key: getKey(next, index), index };
        const item = list.querySelector(`[aria-posinset="${index + 1}"]`);
        const controls = item?.querySelectorAll<HTMLElement>(FOCUSABLE);
        controls?.[kept.control]?.focus({ preventScroll: true });
    });

    const margin = isPage ? scrollMargin : 0;
    const keepFocus = (event: FocusEvent<HTMLDivElement>) => {
        const target = event.target;
        const item = target.closest('[aria-posinset]');
        const position = Number(item?.getAttribute('aria-posinset'));
        if (!item || !position) {
            focused.current = null;
            return;
        }
        const index = position - 1;
        const focusedItem = items[index];
        if (focusedItem === undefined) return;
        const controls = Array.from(item.querySelectorAll(FOCUSABLE));
        focused.current = {
            key: getKey(focusedItem, index),
            index,
            control: Math.max(0, controls.indexOf(target)),
        };
    };
    const releaseFocus = (event: FocusEvent<HTMLDivElement>) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        const target = event.target;
        // A control that a regroup removes still needs its focus back, so only a control still in the page clears it.
        queueMicrotask(() => {
            if (target.isConnected) focused.current = null;
        });
    };
    const renderListItem = (index: number, line?: VirtualItem) => {
        const item = items[index];
        if (item === undefined) return null;
        return (
            <div
                key={getKey(item, index)}
                role="listitem"
                data-part="item"
                aria-posinset={index + 1}
                aria-setsize={items.length}
                {...(line && {
                    'data-index': line.index,
                    ref: virtualizer.measureElement,
                    style: {
                        '--collection-start': `${line.start - margin}px`,
                        '--collection-lane': line.lane,
                    },
                })}
            >
                {renderItem(item, index)}
            </div>
        );
    };
    const renderLine = (line: VirtualItem) => {
        const first = line.index * lanes;
        const indexes = Array.from(
            { length: Math.min(lanes, items.length - first) },
            (_, offset) => first + offset
        );
        return (
            <div
                key={line.key}
                role="none"
                data-part="line"
                data-index={line.index}
                ref={isMeasured ? virtualizer.measureElement : undefined}
                style={{ '--collection-start': `${line.start - margin}px` }}
            >
                {indexes.map((index) => renderListItem(index))}
            </div>
        );
    };

    const list = (
        <div
            ref={listRef}
            role="list"
            aria-label={label}
            aria-labelledby={labelledBy}
            aria-describedby={describedBy}
            data-part="list"
            data-type={type}
            data-orientation={orientation}
            data-measured={isMeasured || undefined}
            onFocus={keepFocus}
            onBlur={releaseFocus}
            style={{
                '--collection-size': `${virtualizer.getTotalSize()}px`,
                '--collection-lanes': lanes,
                '--collection-gap': `${gap}px`,
                '--collection-item-size': `${itemSize}px`,
                ...(isHorizontal &&
                    !isPage && { '--collection-cross-size': `${crossSize}px` }),
            }}
        >
            {virtualizer
                .getVirtualItems()
                .map((line) =>
                    isMasonry
                        ? renderListItem(line.index, line)
                        : renderLine(line)
                )}
        </div>
    );

    if (isPage) {
        return (
            <div
                {...props}
                className={clsx('collection', className)}
                style={style}
                data-scroller="page"
            >
                {list}
            </div>
        );
    }
    return (
        <ScrollArea
            {...props}
            className={clsx('collection', className)}
            style={style}
            orientation={orientation}
            viewportRef={viewportRef}
            data-scroller="own"
        >
            {list}
        </ScrollArea>
    );
}

type FocusedItem = {
    /** The key of the item, which stays with it when items arrive above it. */
    key: Key;
    /** Where the item was last seen, so the search starts there. */
    index: number;
    /** The place of the focused control among the item's controls. */
    control: number;
};

// The focused item keeps its key, so a new item above it can't move focus to another item.
// A removed item leaves its place to the next item, or to the new last item, so focus has somewhere to go.
function findFocused<Item>(
    kept: FocusedItem | null,
    items: readonly Item[],
    getKey: (item: Item, index: number) => Key
): number {
    if (!kept) return -1;
    const seen = items[kept.index];
    if (seen !== undefined && getKey(seen, kept.index) === kept.key)
        return kept.index;
    // ponytail: a linear search, which runs only after the items change around the focused item.
    const found = items.findIndex(
        (item, index) => getKey(item, index) === kept.key
    );
    if (found === -1) return Math.min(kept.index, items.length - 1);
    kept.index = found;
    return found;
}

function isInView(list: HTMLElement | null, isHorizontal: boolean): boolean {
    if (!list) return false;
    const rect = list.getBoundingClientRect();
    if (isHorizontal) return rect.right > 0 && rect.left < window.innerWidth;
    return rect.bottom > 0 && rect.top < window.innerHeight;
}

function readOffset(
    viewport: HTMLElement | null,
    isPage: boolean,
    isHorizontal: boolean
): number {
    if (isPage) return isHorizontal ? window.scrollX : window.scrollY;
    if (!viewport) return 0;
    return isHorizontal ? viewport.scrollLeft : viewport.scrollTop;
}
