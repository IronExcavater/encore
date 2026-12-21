import {
    useCallback,
    useEffect,
    useId,
    useImperativeHandle,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ComponentProps,
    type FocusEvent,
    type Key,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent,
    type ReactNode,
    type RefObject,
} from 'react';
import {
    defaultRangeExtractor,
    measureElement,
    useVirtualizer,
    useWindowVirtualizer,
    type Range,
    type VirtualItem,
} from '@tanstack/react-virtual';
import { Accessibility, Feedback } from '@dnd-kit/dom';
import {
    DragDropProvider,
    KeyboardSensor,
    type DragDropManager,
    PointerSensor,
    type DragEndEvent,
    type DragMoveEvent,
    type DragStartEvent,
} from '@dnd-kit/react';
import { isSortable } from '@dnd-kit/react/sortable';
import clsx from 'clsx';

import useReducedMotion from '../../hooks/useReducedMotion';
import ScrollArea, { type ScrollAreaProps } from '../ScrollArea/ScrollArea';
import Skeleton from '../Skeleton/Skeleton';
import Text from '../Text/Text';
import {
    findTarget as findLanding,
    moveIndex,
    type Slot,
} from '../../helpers/reorder';
import CollectionItem from './CollectionItem';
import {
    buildRows,
    countPlaceholders,
    findRow,
    keyRow,
    placeMasonry,
    type MasonryPlace,
    resolveItemSize,
    resolveLanes,
    type CollectionLayout,
    type CollectionRow,
} from './layout';
import {
    countPageLines,
    moveInLines,
    moveInMasonry,
    type CollectionMove,
} from './navigation';

export type { CollectionLayout };

// Lines past each end of the view stay rendered, so a fast scroll shows no gap.
const OVERSCAN = 4;
// A header measures itself as it shows, so this size only places it until then.
const HEADER_SIZE = 32;
const DEFAULT_END_THRESHOLD = 10;
// A control that is off can't take focus, so the item skips it.
const FOCUSABLE =
    'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [contenteditable], [tabindex]:not([tabindex="-1"]):not(:disabled)';
const CELL = "[data-part='item'][data-position]";
// A drag leaves an inert copy of the item in its place, which can't take focus.
const ITEM = "[data-part='item']:not([data-dnd-placeholder])";
// The keys along the flow and across it, so a horizontal collection turns the arrows with it.
const ARROWS: Record<string, Record<string, CollectionMove>> = {
    vertical: {
        ArrowUp: 'back',
        ArrowDown: 'forward',
        ArrowLeft: 'out',
        ArrowRight: 'in',
    },
    horizontal: {
        ArrowLeft: 'back',
        ArrowRight: 'forward',
        ArrowUp: 'out',
        ArrowDown: 'in',
    },
};

// The keys pick up an item only from its handle, as Space selects an item and Enter goes into it.
const SENSORS = [
    PointerSensor,
    KeyboardSensor.configure({
        preventActivation: (event, source) =>
            !source.handle || event.target !== source.handle,
    }),
];
type DragPlugins = NonNullable<
    ComponentProps<typeof DragDropProvider>['plugins']
>;
// The collection announces a move in its own words, and the dropped item goes to its new place at once.
const PLUGINS: DragPlugins = (defaults) =>
    defaults
        .filter((plugin) => plugin !== Accessibility)
        .map((plugin) =>
            plugin === Feedback
                ? Feedback.configure({ dropAnimation: null })
                : plugin
        );
const STILL_PLUGINS: DragPlugins = (defaults) =>
    defaults
        .filter((plugin) => plugin !== Accessibility)
        .map((plugin) =>
            plugin === Feedback
                ? Feedback.configure({
                      dropAnimation: null,
                      keyboardTransition: null,
                  })
                : plugin
        );

/** The items in view, by index, with both ends in the range. */
export type CollectionRange = { startIndex: number; endIndex: number };

/** What a parent can make a Collection do, through `actionsRef`. */
export type CollectionActions = {
    /** Scrolls the item at an index into view, also one that has not loaded yet. */
    scrollToIndex: (
        index: number,
        options?: { align?: 'start' | 'center' | 'end' | 'auto' }
    ) => void;
};

export type CollectionProps<Item> = Omit<
    ComponentProps<'div'>,
    'children' | 'ref' | 'defaultValue'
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
    /** Rests the scroll on whole rows, or whole items across, when the collection scrolls itself. */
    snap?: boolean;
    /** Fades the edges with more items past them, when the collection scrolls itself, as ScrollArea's `fade` does. */
    fade?: ScrollAreaProps['fade'];
    /** How many items a person can select: none, one or many. */
    selectionMode?: 'none' | 'single' | 'multiple';
    /** The keys of the selected items, when the parent controls the selection. */
    value?: readonly Key[] | undefined;
    /** The keys of the items that start selected. */
    defaultValue?: readonly Key[] | undefined;
    onValueChange?: ((value: Key[]) => void) | undefined;
    /** The number of items in all, when it is known. Each index past the loaded items shows a placeholder. */
    total?: number | undefined;
    /** Whether more items can load after the last one. With no `total`, a view of placeholders follows the items. */
    hasMore?: boolean;
    /** Loads the next items. It runs once for each length of `items`, when `hasMore` is on and the end comes near. */
    onEndReached?: (() => void) | undefined;
    /** How many items before the last loaded item come into view before `onEndReached` runs. */
    endThreshold?: number;
    /** The shape of an item that has not loaded, like a Skeleton around an empty item. The default fills the item. */
    renderPlaceholder?: (index: number) => ReactNode;
    /** Runs when the items in view change, with their indexes, placeholders included. */
    onVisibleRangeChange?: ((range: CollectionRange) => void) | undefined;
    /**
     * The group of an item, like the year of an album. The items of a group must be next to each other, and each group
     * starts with a header that sticks to the top while its items scroll. Masonry has no groups.
     */
    getGroup?: ((item: Item, index: number) => Key) | undefined;
    /** The content of a group's header. The default shows the group as text. */
    renderGroupHeader?: (group: Key) => ReactNode;
    /** Turns the text of each group's header to read along its strip, in a collection that flows across. */
    rotateHeaders?: boolean;
    /** The look of each group's header: glass blurs the items that scroll under it, and solid covers them. */
    surface?: 'glass' | 'solid';
    /** Holds the actions that a parent can call, like `scrollToIndex`. */
    actionsRef?: RefObject<CollectionActions | null> | undefined;
    /**
     * Moves the item at `from` to `to`, after a person drops it there, and the parent changes `items` to match. With it,
     * a person drags an item, or picks it up with Space or Enter on its CollectionHandle and moves it with the arrows.
     */
    onReorder?: ((from: number, to: number) => void) | undefined;
};

/**
 * Shows a long list, grid or masonry of items, and renders only the items in view, on TanStack Virtual. The items
 * flow down or across in lanes, and a change of lanes keeps the first item in view where it was.
 *
 * It is a grid with one tab stop. The arrow, Home, End and Page keys move between items, Enter goes into an item's
 * controls and Escape comes back. With a selection mode, Space, Shift and a click select items. With `onReorder`, a
 * person drags items to a new place, and the keys move an item from its CollectionHandle.
 */
export default function Collection<Item>({
    items,
    getKey,
    renderItem,
    layout = {},
    scroller = 'own',
    snap = false,
    fade = false,
    selectionMode = 'none',
    value,
    defaultValue = [],
    onValueChange,
    total,
    hasMore = false,
    onEndReached,
    endThreshold = DEFAULT_END_THRESHOLD,
    renderPlaceholder = renderBlank,
    onVisibleRangeChange,
    getGroup,
    renderGroupHeader = renderGroupName,
    rotateHeaders = true,
    surface = 'glass',
    actionsRef,
    onReorder,
    className,
    style,
    'aria-label': label,
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
    ...props
}: CollectionProps<Item>) {
    // The name belongs to the list role, and every other native prop goes to the root.
    const { type = 'list', orientation = 'vertical', gap = 0 } = layout;
    const isHorizontal = orientation === 'horizontal';
    const isPage = scroller === 'page';
    const isMasonry = type === 'masonry';
    const isMeasured = isMasonry || layout.measure === true;
    const listRef = useRef<HTMLDivElement>(null);
    const viewportRef = useRef<HTMLDivElement>(null);
    const [crossSize, setCrossSize] = useState(0);
    const [scrollMargin, setScrollMargin] = useState(0);
    const [viewSize, setViewSize] = useState(0);
    // The sticky header covers the start of the view, so a scroll to an item stops past it.
    const [headerCover, setHeaderCover] = useState(0);
    const lanes = resolveLanes(layout, crossSize);
    const itemSize = resolveItemSize(layout, crossSize, lanes);
    const cellCount =
        items.length +
        countPlaceholders({
            loaded: items.length,
            total,
            hasMore,
            lanes,
            viewSize,
            itemSize,
            gap,
        });
    // The item that holds focus stays rendered out of view, so a scroll never drops focus to the page.
    // It is also the tab stop, so it stays after focus leaves, and the state rerenders the tab stop when it moves.
    const focused = useRef<FocusedItem | null>(null);
    const [, showTabStop] = useState<Key | null>(null);
    const hasFocus = useRef(false);
    const pendingFocus = useRef(false);
    const pointerDown = useRef(false);
    // Tab passes focus through the grid on its way out, which must not move the tab stop.
    const isLeaving = useRef(false);
    // The element that had focus last, so focus that comes back to it, like after a window switch, stays there.
    const lastFocus = useRef<Element | null>(null);
    // The rows keep one identity between renders, as the key of each row reads them.
    const groups = useMemo(
        () => (getGroup && !isMasonry ? items.map(getGroup) : []),
        [items, getGroup, isMasonry]
    );
    const rows = useMemo(
        () => buildRows(cellCount, isMasonry ? 1 : lanes, groups),
        [cellCount, lanes, isMasonry, groups]
    );
    const [innerValue, setInnerValue] = useState(defaultValue);
    const selected = new Set(value ?? innerValue);
    const anchor = useRef<Key | null>(null);
    // The item that a person drags, and the place where it lands if they drop it now.
    const [drag, setDrag] = useState<DragMove | null>(null);
    // After a cancel the items glide back, and after a drop they stay where they show.
    const [isCancelled, setCancelled] = useState(false);
    const [announcement, setAnnouncement] = useState('');
    // The manager of a drag from the keys, which moves the dragged item over the gap.
    const dragManager = useRef<DragDropManager | null>(null);
    const instructionsId = useId();
    const isReduced = useReducedMotion();

    // A line keeps the key of its first item, so it stays the same element as items load.
    // TanStack rebuilds every measurement when this function changes, so it keeps one identity between scrolls.
    const getLineKey = useCallback(
        (line: number): Key => {
            const row = rows[line];
            if (!row) return line;
            const item = row.type === 'line' ? items[row.start] : undefined;
            return keyRow(
                row,
                item === undefined ? undefined : getKey(item, row.start)
            );
        },
        [rows, items, getKey]
    );
    const options = {
        count: rows.length,
        estimateSize: (line: number) =>
            rows[line]?.type === 'header' ? HEADER_SIZE : itemSize,
        gap,
        horizontal: isHorizontal,
        overscan: OVERSCAN,
        scrollPaddingStart: headerCover,
        lanes: isMasonry ? lanes : 1,
        // Masonry puts an item in a lane after it measures the item, so the item goes to the shortest lane.
        laneAssignmentMode: 'measured' as const,
        getItemKey: getLineKey,
        // The focused line and the header that sticks stay rendered when they are out of view.
        rangeExtractor: (range: Range) => {
            const indexes = defaultRangeExtractor(range);
            const item = findFocused(focused.current, items, getKey);
            const kept = [
                item < 0 ? -1 : findRow(rows, item),
                findHeader(rows, range.startIndex),
            ];
            const extra = kept.filter(
                (line) =>
                    line >= 0 && line < range.count && !indexes.includes(line)
            );
            if (extra.length === 0) return indexes;
            return [...new Set([...indexes, ...extra])].sort((a, b) => a - b);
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

    // Placeholders with no total fill one view, so the collection reads the size of its view along the flow.
    useLayoutEffect(() => {
        if (isPage) {
            const readWindow = () =>
                setViewSize(
                    isHorizontal ? window.innerWidth : window.innerHeight
                );
            readWindow();
            // An observer can't watch the window, so its resize event gives its size.
            window.addEventListener('resize', readWindow);
            return () => window.removeEventListener('resize', readWindow);
        }
        const viewport = viewportRef.current;
        if (!viewport) return;
        const read = () =>
            setViewSize(
                isHorizontal ? viewport.clientWidth : viewport.clientHeight
            );
        read();
        const observer = new ResizeObserver(read);
        observer.observe(viewport);
        return () => observer.disconnect();
    }, [isPage, isHorizontal]);

    // The scroll handler reads the latest rows, so a lane change can find the item that it showed.
    // The effects read the latest callbacks, so a new callback each render runs nothing again.
    const latest = useRef({ rows, onEndReached, onVisibleRangeChange });
    useLayoutEffect(() => {
        latest.current = { rows, onEndReached, onVisibleRangeChange };
    });
    const shownItem = useRef(0);
    useEffect(() => {
        const viewport = viewportRef.current;
        const target = isPage ? window : viewport;
        if (!target) return;
        const remember = () => {
            // An anchor below or above the window would pull the page back to this list on a resize.
            if (isPage && !isInView(listRef.current, isHorizontal)) {
                shownItem.current = 0;
                return;
            }
            const offset = readOffset(viewport, isPage, isHorizontal);
            const line = virtualizer.getVirtualItemForOffset(offset);
            if (!line) return;
            shownItem.current = latest.current.rows[line.index]?.start ?? 0;
        };
        target.addEventListener('scroll', remember, { passive: true });
        return () => target.removeEventListener('scroll', remember);
    }, [virtualizer, isPage, isHorizontal]);

    // A new layout moves every line, so the view goes back to the first item that it showed.
    // TanStack keeps old sizes when estimateSize, the axis or the measure mode changes, so every layout value clears them.
    const layoutKey = `${JSON.stringify(layout)} ${lanes} ${itemSize}`;
    // TanStack keeps each place's lane, so a masonry drop lays the wall out again with the sizes that it measured.
    const flowAgain = useRef(false);
    useLayoutEffect(() => {
        if (!flowAgain.current) return;
        flowAgain.current = false;
        const sizes = new Map(virtualizer.itemSizeCache);
        virtualizer.measure();
        sizes.forEach((size, key) => virtualizer.itemSizeCache.set(key, size));
    }, [items, virtualizer]);
    const shownLayout = useRef(layoutKey);
    useLayoutEffect(() => {
        if (shownLayout.current === layoutKey) return;
        shownLayout.current = layoutKey;
        virtualizer.measure();
        // A moved element keeps its size, so its observer stays quiet, and this effect measures each one.
        // A header always measures itself, so it measures again in every layout.
        const measured = isMeasured
            ? ':scope > [data-index]'
            : ":scope > [data-part='header']";
        // TanStack's measureElement does nothing for 150ms after a scroll, so the effect gives each size directly.
        listRef.current
            ?.querySelectorAll<HTMLElement>(measured)
            .forEach((element) =>
                virtualizer.resizeItem(
                    virtualizer.indexFromElement(element),
                    measureElement(element, undefined, virtualizer)
                )
            );
        if (shownItem.current === 0) return;
        virtualizer.scrollToIndex(findRow(rows, shownItem.current), {
            align: 'start',
        });
    }, [layoutKey, rows, isMeasured, virtualizer]);

    // New items, lanes or a layout type can move the focused item, so focus goes back to it.
    // A key press also moves focus here, after the item that it goes to renders.
    // ponytail: it runs after each render, and it returns at once unless focus has to move.
    const restoreFocus = () => {
        const kept = focused.current;
        const list = listRef.current;
        if (!kept || !list) return;
        const index = findFocused(kept, items, getKey);
        const next = items[index];
        if (next === undefined) {
            focused.current = null;
            return;
        }
        const key = getKey(next, index);
        if (key !== kept.key) {
            focused.current = { ...kept, key, index };
            showTabStop(key);
        }
        const isLost =
            hasFocus.current && !list.contains(document.activeElement);
        if (!pendingFocus.current && !isLost) return;
        const cell = list.querySelector<HTMLElement>(
            `${ITEM}[data-position="${index}"]`
        );
        if (!cell) return;
        const controls = findControls(cell);
        const target = controls[kept.control] ?? cell;
        // The grid moves this focus itself, so it is no entry from outside.
        lastFocus.current = target;
        target.focus({ preventScroll: true });
        pendingFocus.current = false;
    };
    useLayoutEffect(restoreFocus);
    // A drop runs before dnd-kit gives the item back, so the drop reads the focus code of a later render.
    const restoreLater = useRef(restoreFocus);
    useLayoutEffect(() => {
        restoreLater.current = restoreFocus;
    });

    // The range counts rows in view, without the rows past each end, and an index counts items.
    const range = virtualizer.range;
    // TanStack updates its measurements when it gives the rows to render, so the sizes below read them after that.
    const shownRows = virtualizer.getVirtualItems();
    const firstShown = range ? (rows[range.startIndex]?.start ?? -1) : -1;
    const lastShown = range ? findLastItem(rows[range.endIndex]) : -1;
    const stickyRow = range ? findHeader(rows, range.startIndex) : -1;
    // TanStack measures the header after it renders, so the size reaches the scroll options here.
    const stickySize =
        stickyRow < 0
            ? 0
            : (virtualizer.measurementsCache[stickyRow]?.size ?? 0);
    useLayoutEffect(() => setHeaderCover(stickySize), [stickySize]);
    useEffect(() => {
        if (lastShown < 0) return;
        latest.current.onVisibleRangeChange?.({
            startIndex: firstShown,
            endIndex: lastShown,
        });
    }, [firstShown, lastShown]);

    // ponytail: one call for each length, so a load that fails waits for new items; the parent retries.
    // A request counts only when a loader takes it, so a loader that comes later still loads the page.
    const requested = useRef(-1);
    const canLoad = onEndReached !== undefined;
    useEffect(() => {
        if (!hasMore || !canLoad) return;
        if (lastShown < items.length - 1 - endThreshold) return;
        if (requested.current === items.length) return;
        requested.current = items.length;
        latest.current.onEndReached?.();
    }, [hasMore, canLoad, lastShown, items.length, endThreshold]);

    useImperativeHandle(
        actionsRef,
        () => ({
            scrollToIndex: (index, options) =>
                virtualizer.scrollToIndex(findRow(rows, index), options),
        }),
        [virtualizer, rows]
    );

    const margin = isPage ? scrollMargin : 0;
    const focusedIndex = findFocused(focused.current, items, getKey);
    // With no focused item yet, the tab stop is the first item in view, so Tab doesn't scroll back.
    const activeIndex =
        focusedIndex < 0
            ? Math.max(0, Math.min(firstShown, items.length - 1))
            : focusedIndex;
    const isSelectable = selectionMode !== 'none';

    const changeSelection = (next: Key[]) => {
        setInnerValue(next);
        onValueChange?.(next);
    };
    // A range starts at the anchor, the item that a person selected last.
    // Without an anchor, or when its item is gone, the focused item becomes the anchor.
    const findAnchor = (focusedIndex: number): number => {
        const from = anchor.current;
        const found =
            from === null
                ? -1
                : items.findIndex(
                      (item, other) => getKey(item, other) === from
                  );
        if (found !== -1) return found;
        const item = items[focusedIndex];
        anchor.current = item === undefined ? null : getKey(item, focusedIndex);
        return focusedIndex;
    };
    const selectRange = (start: number, index: number) => {
        const low = Math.min(start, index);
        const high = Math.max(start, index);
        changeSelection(
            items
                .slice(low, high + 1)
                .map((item, offset) => getKey(item, low + offset))
        );
    };
    const selectItem = (key: Key, toggle: boolean) => {
        anchor.current = key;
        if (selectionMode === 'single' || !toggle) {
            changeSelection([key]);
            return;
        }
        const current = Array.from(selected);
        changeSelection(
            selected.has(key)
                ? current.filter((other) => other !== key)
                : [...current, key]
        );
    };

    const moveFocus = (index: number) => {
        const item = items[index];
        if (item === undefined) return;
        const key = getKey(item, index);
        focused.current = { key, index, control: -1 };
        pendingFocus.current = true;
        showTabStop(key);
        const row = findRow(rows, index);
        // A far move, like End in a long list, jumps, because an eased scroll would render every row on the way.
        const isNear = virtualizer
            .getVirtualItems()
            .some((shown) => shown.index === row);
        virtualizer.scrollToIndex(row, {
            behavior: isNear && !isReduced ? 'smooth' : 'auto',
        });
    };
    const findMove = (event: KeyboardEvent): CollectionMove | undefined => {
        const isCommand = event.ctrlKey || event.metaKey;
        // One lane has no line to cross, so Home and End go to the ends of the collection.
        const isWhole = isCommand || lanes === 1;
        if (event.key === 'Home') return isWhole ? 'first' : 'lineStart';
        if (event.key === 'End') return isWhole ? 'last' : 'lineEnd';
        if (event.key === 'PageUp') return 'pageBack';
        if (event.key === 'PageDown') return 'pageForward';
        return ARROWS[orientation]?.[event.key];
    };
    const findTarget = (index: number, move: CollectionMove): number => {
        const view = virtualizer.scrollRect;
        if (isMasonry) {
            const page = (isHorizontal ? view?.width : view?.height) ?? 0;
            return moveInMasonry(index, move, {
                // A placeholder can't take focus, so the keys move among the loaded items.
                boxes: virtualizer.measurementsCache.slice(0, items.length),
                lanes,
                page,
            });
        }
        const page = range
            ? countPageLines(rows, range.startIndex, range.endIndex)
            : 1;
        return moveInLines(index, move, { rows, count: items.length, page });
    };
    // The grid is one tab stop, so Tab skips the controls of the items that follow.
    const leaveGrid = (
        list: HTMLElement,
        target: Element,
        cell: Element,
        backward: boolean
    ) => {
        const controls: Element[] = findControls(cell);
        const place = controls.indexOf(target);
        // The browser moves between the controls of one item, and from its first control back to the item.
        const isInside = backward || place < controls.length - 1;
        if (place >= 0 && isInside) return;
        const last = findControls(list).at(-1);
        // The browser then moves focus past the grid, or past the last control in it.
        const stop = backward ? list : last;
        if (!stop || stop === target) return;
        isLeaving.current = true;
        stop.focus({ preventScroll: true });
        isLeaving.current = false;
    };
    const navigate = (event: KeyboardEvent<HTMLDivElement>) => {
        // The keys move the dragged item, so they don't move focus.
        if (drag) return;
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;
        const cell = target.closest<HTMLElement>(CELL);
        if (!cell || !event.currentTarget.contains(cell)) return;
        const index = Number(cell.dataset.position);
        if (event.key === 'Tab') {
            leaveGrid(event.currentTarget, target, cell, event.shiftKey);
            return;
        }
        if (target !== cell) {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            cell.focus();
            return;
        }
        const move = findMove(event);
        if (move) {
            event.preventDefault();
            const next = findTarget(index, move);
            if (event.shiftKey && selectionMode === 'multiple')
                selectRange(findAnchor(index), next);
            if (next !== index) moveFocus(next);
            return;
        }
        const item = items[index];
        if (item === undefined) return;
        const isCommand = event.ctrlKey || event.metaKey;
        if (event.key === 'Enter' || event.key === 'F2') {
            const [control] = findControls(cell);
            if (!control) return;
            event.preventDefault();
            control.focus();
            return;
        }
        if (event.key === ' ' && isSelectable) {
            event.preventDefault();
            selectItem(getKey(item, index), true);
            return;
        }
        if (event.key === 'a' && isCommand && selectionMode === 'multiple') {
            event.preventDefault();
            changeSelection(items.map(getKey));
        }
    };
    const selectByPointer = (event: MouseEvent<HTMLDivElement>) => {
        const target = event.target;
        if (!isSelectable || !(target instanceof Element)) return;
        const cell = target.closest<HTMLElement>(CELL);
        if (!cell || !event.currentTarget.contains(cell)) return;
        // A click on a control in the item belongs to that control.
        const control = target.closest(FOCUSABLE);
        if (control && control !== cell && cell.contains(control)) return;
        const index = Number(cell.dataset.position);
        const item = items[index];
        if (item === undefined) return;
        if (event.shiftKey && selectionMode === 'multiple') {
            selectRange(findAnchor(activeIndex), index);
            return;
        }
        selectItem(getKey(item, index), event.ctrlKey || event.metaKey);
    };

    const keepFocus = (event: FocusEvent<HTMLDivElement>) => {
        const list = event.currentTarget;
        const target = event.target;
        const isPointer = pointerDown.current;
        pointerDown.current = false;
        hasFocus.current = true;
        if (isLeaving.current) return;
        const cell = target.closest<HTMLElement>(CELL);
        if (!cell || !list.contains(cell)) return;
        const index = Number(cell.dataset.position);
        const item = items[index];
        if (item === undefined) return;
        const key = getKey(item, index);
        // Tab can land on a control of any rendered item, so focus that comes in goes to the tab stop.
        const isReturn = target === lastFocus.current;
        lastFocus.current = target;
        const isEntry =
            !isPointer && !isReturn && !list.contains(event.relatedTarget);
        const isTabStop = target === cell && index === activeIndex;
        if (isEntry && !isTabStop) {
            // The tab stop can be out of view, so this focus scrolls to it.
            list.querySelector<HTMLElement>(
                `${ITEM}[data-position="${activeIndex}"]`
            )?.focus();
            return;
        }
        const controls: Element[] = findControls(cell);
        focused.current = { key, index, control: controls.indexOf(target) };
        showTabStop(key);
    };
    const notePointer = (event: PointerEvent<HTMLDivElement>) => {
        pointerDown.current = true;
        // The press moves focus before the click, so a Shift range starts from the item that had focus.
        if (event.shiftKey) findAnchor(activeIndex);
    };
    const releaseFocus = (event: FocusEvent<HTMLDivElement>) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        const target = event.target;
        // A control that a regroup removes still needs its focus back, so only a control still in the page clears it.
        queueMicrotask(() => {
            if (target.isConnected) hasFocus.current = false;
        });
    };
    // WebKit runs a glide on after its transition goes away, so a dropped item would jump, and the drop stops it.
    useLayoutEffect(() => {
        if (drag || isCancelled) return;
        listRef.current?.querySelectorAll(ITEM).forEach((item) =>
            item.getAnimations().forEach((glide) => {
                if (
                    glide instanceof CSSTransition &&
                    glide.transitionProperty === 'translate'
                )
                    glide.cancel();
            })
        );
    }, [drag, isCancelled]);
    // The drag as the events see it: a key or a scroll can come before React renders the last change.
    const dragNow = useRef<DragMove | null>(null);
    const changeDrag = (next: DragMove | null) => {
        dragNow.current = next;
        setDrag(next);
    };
    // The keys move the gap by one item, or by one line of a grid, before dnd-kit sees them.
    const moveGap = useRef((_event: globalThis.KeyboardEvent) => {});
    useLayoutEffect(() => {
        const keys = ARROWS[orientation] ?? {};
        const steps: Partial<Record<CollectionMove, number>> =
            lanes > 1
                ? { back: -lanes, forward: lanes, out: -1, in: 1 }
                : { back: -1, forward: 1 };
        moveGap.current = (event) => {
            const current = dragNow.current;
            const move = keys[event.key];
            if (!current || !move) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            const to = Math.min(
                items.length - 1,
                Math.max(0, current.to + (steps[move] ?? 0))
            );
            aim(to);
            virtualizer.scrollToIndex(findRow(rows, to), { align: 'auto' });
        };
    });
    // The window hears a key before dnd-kit, which listens on the document.
    const listenKeys = useRef<
        ((event: globalThis.KeyboardEvent) => void) | null
    >(null);
    const stopKeys = () => {
        if (listenKeys.current)
            window.removeEventListener('keydown', listenKeys.current, {
                capture: true,
            });
        listenKeys.current = null;
    };
    useEffect(() => stopKeys, []);

    const pickUp = (event: DragStartEvent, manager: DragDropManager) => {
        const move = readDrag(event.operation);
        const item = move ? items[move.from] : undefined;
        if (!move || item === undefined) return;
        dragManager.current = isKeyboard(event) ? manager : null;
        if (dragManager.current) {
            const listener = (key: globalThis.KeyboardEvent) =>
                moveGap.current(key);
            listenKeys.current = listener;
            window.addEventListener('keydown', listener, { capture: true });
        }
        const cell = event.operation.source?.element;
        const controls: Element[] = cell ? findControls(cell) : [];
        // The dragged item holds focus, so it stays rendered while it scrolls out of view.
        focused.current = {
            key: getKey(item, move.from),
            index: move.from,
            control: controls.findIndex(
                (control) => control === document.activeElement
            ),
        };
        changeDrag(move);
        setCancelled(false);
        setAnnouncement(`Picked up item ${move.from + 1} of ${items.length}.`);
    };
    // The gap moves to a new place, and the status says where the item lands.
    const aim = (to: number) => {
        const current = dragNow.current;
        if (!current || to === current.to) return;
        changeDrag({ ...current, to });
        floatOver(to);
        setAnnouncement(
            to === current.from
                ? `Back at position ${current.from + 1}.`
                : `Over position ${to + 1} of ${items.length}.`
        );
    };
    // A pointer finds its place among the places in the preview, which never move under it.
    const placeAt = (x: number, y: number) => {
        const list = listRef.current;
        const current = dragNow.current;
        if (!current || !list) return;
        const box = list.getBoundingClientRect();
        const point = isHorizontal
            ? { along: x - box.left, across: y - box.top }
            : { along: y - box.top, across: x - box.left };
        const places = [
            current.to,
            ...findShownItems().filter((index) => index !== current.to),
        ];
        const preview = isMasonry
            ? readPlaces(current, Math.max(...places) + 1).preview
            : null;
        const slots: Slot[] = [];
        for (const place of places) {
            const slot = preview ? preview[place] : readSlot(place);
            if (!slot) return;
            slots.push(slot);
        }
        aim(places[findLanding(point, slots, 0)] ?? current.to);
    };
    // The last point of a pointer drag, so a scroll under a still pointer finds the new place.
    const pointer = useRef<{ x: number; y: number } | null>(null);
    const follow = (event: DragMoveEvent) => {
        if (isKeyboard(event)) return;
        // dnd-kit sends the move before it updates the position, so the event holds the new point.
        const last = event.operation.position.current;
        const x = event.to?.x ?? last.x + (event.by?.x ?? 0);
        const y = event.to?.y ?? last.y + (event.by?.y ?? 0);
        pointer.current = { x, y };
        placeAt(x, y);
    };
    useEffect(() => {
        const target = isPage ? window : viewportRef.current;
        if (!drag || dragManager.current || !target) return;
        const placeAgain = () => {
            if (pointer.current) placeAt(pointer.current.x, pointer.current.y);
        };
        target.addEventListener('scroll', placeAgain, { passive: true });
        return () => target.removeEventListener('scroll', placeAgain);
    });
    const drop = (event: DragEndEvent) => {
        const move = dragNow.current;
        changeDrag(null);
        setCancelled(event.canceled);
        stopKeys();
        pointer.current = null;
        if (!move) return;
        const isMoved = !event.canceled && move.to !== move.from;
        const place = isMoved ? move.to : move.from;
        setAnnouncement(
            event.canceled
                ? `Move cancelled. The item stays at position ${move.from + 1}.`
                : `Dropped at position ${place + 1} of ${items.length}.`
        );
        // The moved item can't take focus until dnd-kit puts it back, so focus goes back to it a frame later.
        if (focused.current) {
            focused.current = { ...focused.current, index: place };
            requestAnimationFrame(() => {
                pendingFocus.current = true;
                restoreLater.current();
            });
        }
        if (!isMoved) return;
        flowAgain.current = isMasonry;
        onReorder?.(move.from, move.to);
    };

    // The dragged item from the keys floats over the gap, as a dragged item from a pointer floats under it.
    const floatOver = (to: number) => {
        const manager = dragManager.current;
        const list = listRef.current;
        const current = dragNow.current;
        const slot =
            isMasonry && current
                ? readPlaces(current, to + 1).preview[to]
                : readSlot(to);
        if (!manager || !list || !slot) return;
        const box = list.getBoundingClientRect();
        const along = slot.start + slot.size / 2;
        const across = slot.crossStart + slot.crossSize / 2;
        manager.actions.move({
            to: {
                x: box.left + (isHorizontal ? along : across),
                y: box.top + (isHorizontal ? across : along),
            },
            propagate: false,
        });
    };
    // The box of a place, along and across the flow, from the sizes that the virtualiser keeps for every line.
    const readSlot = (index: number): Slot | undefined => {
        const line = findRow(rows, index);
        const row = rows[line];
        const measured = virtualizer.measurementsCache[line];
        if (row?.type !== 'line' || !measured) return undefined;
        const laneSize = (crossSize - (lanes - 1) * gap) / lanes;
        // The page virtualiser counts from the top of the page, and the pointer counts from the list.
        return {
            start: measured.start - (isPage ? scrollMargin : 0),
            size: measured.size,
            crossStart: (index - row.start) * (laneSize + gap),
            crossSize: laneSize,
        };
    };
    const findShownItems = (): number[] =>
        virtualizer.getVirtualItems().flatMap((line) => {
            const row = rows[line.index];
            if (row?.type !== 'line') return [];
            const end = Math.min(row.end, items.length);
            return Array.from(
                { length: Math.max(0, end - row.start) },
                (_, offset) => row.start + offset
            );
        });
    // Masonry places each item after the items before it, so a move changes the places of every item after it.
    // ponytail: one pass over the items up to the end of the view on each move, so cache the places if lists grow huge.
    const readPlaces = (
        move: DragMove,
        end: number
    ): { own: Slot[]; preview: Slot[] } => {
        const laneSize = (crossSize - (lanes - 1) * gap) / lanes;
        // The places that show now come from the virtualiser, so a shift starts from where an item really is.
        const places: MasonryPlace[] = [];
        const sizes: number[] = [];
        for (let index = 0; index < Math.min(end, items.length); index++) {
            const measured = virtualizer.measurementsCache[index];
            if (!measured) break;
            places.push({
                lane: measured.lane,
                start: measured.start - (isPage ? scrollMargin : 0),
            });
            sizes.push(measured.size);
        }
        // The item at a place in the preview is the one that a move back from the landing place puts there.
        const moved = places.map(
            (_, place) =>
                sizes[moveIndex(place, move.to, move.from)] ?? itemSize
        );
        // A drop lays the wall out again, so the preview is a new layout from where the wall starts.
        const origin = places[0]?.start ?? 0;
        const flow = placeMasonry(moved, lanes, gap);
        const toSlot = (lane: number, start: number, size: number): Slot => ({
            start,
            size,
            crossStart: lane * (laneSize + gap),
            crossSize: laneSize,
        });
        return {
            own: places.map((place, index) =>
                toSlot(place.lane, place.start, sizes[index] ?? itemSize)
            ),
            preview: flow.map((place, index) =>
                toSlot(
                    place.lane,
                    origin + place.start,
                    moved[index] ?? itemSize
                )
            ),
        };
    };
    const toShift = (along: number, across: number, name: string) => ({
        [`--collection-${name}-x`]: `${isHorizontal ? along : across}px`,
        [`--collection-${name}-y`]: `${isHorizontal ? across : along}px`,
    });
    // The places of a masonry drag, worked out once for each render.
    const masonryPlaces =
        drag && isMasonry
            ? readPlaces(
                  drag,
                  Math.max(drag.from, drag.to, ...findShownItems()) + 1
              )
            : null;
    // An item between the two ends of a move slides one place, so the gap opens where the dragged item lands.
    const shiftItem = (index: number) => {
        if (!drag || index === drag.from) return undefined;
        const place = moveIndex(index, drag.from, drag.to);
        // A masonry item past the move can change lane with no change of place.
        if (masonryPlaces) {
            const own = masonryPlaces.own[index];
            const next = masonryPlaces.preview[place];
            if (!own || !next) return undefined;
            return toShift(
                next.start - own.start,
                next.crossStart - own.crossStart,
                'shift'
            );
        }
        if (place === index) return undefined;
        // Items of one lane can have other sizes, so they slide by the size of the dragged item.
        if (lanes === 1) {
            const size = readSlot(drag.from)?.size ?? itemSize;
            return toShift(Math.sign(place - index) * (size + gap), 0, 'shift');
        }
        const own = readSlot(index);
        const next = readSlot(place);
        if (!own || !next) return undefined;
        return toShift(
            next.start - own.start,
            next.crossStart - own.crossStart,
            'shift'
        );
    };
    // The placeholder that dnd-kit leaves is the gap, and it moves to the place where the item lands.
    const findGap = () => {
        if (!drag || drag.to === drag.from) return undefined;
        const own = masonryPlaces?.own[drag.from] ?? readSlot(drag.from);
        const next = masonryPlaces?.preview[drag.to] ?? readSlot(drag.to);
        if (!own || !next) return undefined;
        if (lanes > 1 || masonryPlaces)
            return toShift(
                next.start - own.start,
                next.crossStart - own.crossStart,
                'gap'
            );
        const along =
            drag.to > drag.from
                ? next.start + next.size - (own.start + own.size)
                : next.start - own.start;
        return toShift(along, 0, 'gap');
    };

    const renderCell = (index: number, lane: number) => {
        const item = items[index];
        // A placeholder has no position, so the keys, a click and focus pass it by.
        if (item === undefined)
            return (
                <div
                    key={`placeholder:${index}`}
                    role="gridcell"
                    data-part="item"
                    aria-busy
                    aria-colindex={lane + 1}
                >
                    {/* The shape is inert, so a control in a placeholder can't take focus or a click. */}
                    <div data-part="placeholder" inert>
                        {renderPlaceholder(index)}
                    </div>
                </div>
            );
        const key = getKey(item, index);
        const isSelected = selected.has(key);
        const cell = {
            role: 'gridcell',
            'data-part': 'item',
            'data-position': index,
            'data-selected': isSelected || undefined,
            style: shiftItem(index),
            'aria-colindex': lane + 1,
            'aria-selected': isSelectable ? isSelected : undefined,
            tabIndex: index === activeIndex ? 0 : -1,
        };
        // The cells of a line share a parent, so an item key can't clash with a placeholder key.
        if (!onReorder)
            return (
                <div key={`item:${String(key)}`} {...cell}>
                    {renderItem(item, index)}
                </div>
            );
        return (
            <CollectionItem
                key={`item:${String(key)}`}
                sortableId={typeof key === 'bigint' ? String(key) : key}
                index={index}
                describedBy={instructionsId}
                {...cell}
            >
                {renderItem(item, index)}
            </CollectionItem>
        );
    };
    // Masonry has no lines, so each item is a row of its own that sits in its lane.
    const renderMasonryRow = (line: VirtualItem) => {
        return (
            <div
                key={line.key}
                role="row"
                data-part="line"
                data-index={line.index}
                aria-rowindex={line.index + 1}
                ref={virtualizer.measureElement}
                style={{
                    '--collection-start': `${line.start - margin}px`,
                    '--collection-lane': line.lane,
                }}
            >
                {renderCell(line.index, 0)}
            </div>
        );
    };
    // A header sticks to the top while its group is in view, so a person always sees the group they are in.
    const renderHeader = (line: VirtualItem, group: Key) => (
        <div
            key={line.key}
            role="row"
            data-part="header"
            data-index={line.index}
            data-sticky={line.index === stickyRow || undefined}
            aria-rowindex={line.index + 1}
            ref={virtualizer.measureElement}
            style={{ '--collection-start': `${line.start - margin}px` }}
        >
            <div role="rowheader" aria-colspan={lanes}>
                {renderGroupHeader(group)}
            </div>
        </div>
    );
    const renderRow = (line: VirtualItem) => {
        const row = rows[line.index];
        if (!row) return null;
        if (row.type === 'header') return renderHeader(line, row.group);
        return renderLine(line, row);
    };
    const renderLine = (
        line: VirtualItem,
        row: CollectionRow & { type: 'line' }
    ) => {
        const first = row.start;
        const indexes = Array.from(
            { length: row.end - row.start },
            (_, offset) => first + offset
        );
        return (
            <div
                key={line.key}
                role="row"
                data-part="line"
                data-index={line.index}
                aria-rowindex={line.index + 1}
                ref={isMeasured ? virtualizer.measureElement : undefined}
                style={{ '--collection-start': `${line.start - margin}px` }}
            >
                {indexes.map((index) => renderCell(index, index - first))}
            </div>
        );
    };

    // A count of -1 tells a screen reader that the number of rows is not known yet.
    const isUnknown = hasMore && total === undefined;
    const rowCount = isUnknown ? -1 : rows.length;
    // A horizontal collection keeps its lines as rows, so a screen reader reads each line across, as the keys move.
    const list = (
        <div
            ref={listRef}
            role="grid"
            // The grid takes focus for a moment, so Shift+Tab leaves from it to the element before.
            tabIndex={-1}
            aria-label={label}
            aria-labelledby={labelledBy}
            aria-describedby={describedBy}
            aria-rowcount={rowCount}
            aria-colcount={isMasonry ? 1 : lanes}
            aria-multiselectable={selectionMode === 'multiple' || undefined}
            data-part="list"
            data-type={type}
            data-orientation={orientation}
            data-rotate-headers={rotateHeaders || undefined}
            data-surface={surface}
            data-measured={isMeasured || undefined}
            data-dragging={drag ? '' : undefined}
            data-cancelled={isCancelled || undefined}
            onFocus={keepFocus}
            onBlur={releaseFocus}
            onKeyDown={navigate}
            onClick={selectByPointer}
            onPointerDown={notePointer}
            onPointerUp={() => {
                pointerDown.current = false;
            }}
            style={{
                '--collection-size': `${virtualizer.getTotalSize()}px`,
                '--collection-lanes': lanes,
                '--collection-gap': `${gap}px`,
                '--collection-item-size': `${itemSize}px`,
                ...findGap(),
                ...(isHorizontal &&
                    !isPage && { '--collection-cross-size': `${crossSize}px` }),
            }}
        >
            {shownRows.map((line) =>
                isMasonry ? renderMasonryRow(line) : renderRow(line)
            )}
        </div>
    );

    // A drag starts only in a collection that can reorder, so the others have no drag listeners.
    const content = onReorder ? (
        <DragDropProvider
            sensors={SENSORS}
            plugins={isReduced ? STILL_PLUGINS : PLUGINS}
            onDragStart={pickUp}
            onDragMove={follow}
            onDragEnd={drop}
        >
            {list}
            <Text render={<p role="status" />} className="sr-only">
                {announcement}
            </Text>
            <Text render={<p id={instructionsId} hidden />}>
                Press Space or Enter to pick up the item. Move it with the arrow
                keys, then press Space or Enter to drop it, or Escape to cancel.
            </Text>
        </DragDropProvider>
    ) : (
        list
    );

    if (isPage) {
        return (
            <div
                {...props}
                className={clsx('collection', className)}
                style={style}
                data-scroller="page"
            >
                {content}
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
            focusable={false}
            fade={fade}
            data-scroller="own"
            data-snap={snap || undefined}
        >
            {content}
        </ScrollArea>
    );
}

// The default placeholder fills the item, so the shape of the collection shows while it loads.
function renderBlank(): ReactNode {
    return (
        <Skeleton>
            <div data-part="blank" />
        </Skeleton>
    );
}

function renderGroupName(group: Key): ReactNode {
    return <Text>{String(group)}</Text>;
}

// ponytail: a walk back through one group's lines on each scroll, so a precomputed header index helps if groups grow huge.
function findHeader(rows: readonly CollectionRow[], row: number): number {
    for (let at = Math.min(row, rows.length - 1); at >= 0; at--) {
        if (rows[at]?.type === 'header') return at;
    }
    return -1;
}

// A header comes before its first item, so the item before it is the last one that a header row shows.
function findLastItem(row: CollectionRow | undefined): number {
    if (!row) return -1;
    return (row.type === 'line' ? row.end : row.start) - 1;
}

type DragMove = { from: number; to: number };

// Items move in the DOM only on drop, so a sortable's index is still the place where it was.
function readDrag(operation: DragStartEvent['operation']): DragMove | null {
    const { source, target } = operation;
    if (!isSortable(source)) return null;
    const from = source.sortable.index;
    return { from, to: isSortable(target) ? target.sortable.index : from };
}

type FocusedItem = {
    /** The key of the item, which stays with it when items arrive above it. */
    key: Key;
    /** Where the item was last seen, so the search starts there. */
    index: number;
    /** The place of the focused control among the item's controls, or -1 for the item itself. */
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

// A hidden control can't take focus either, and a selector can't see that.
function findControls(root: Element): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (control) => control.checkVisibility()
    );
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

// A keyboard drag moves from item to item, and a pointer drag moves freely.
function isKeyboard(event: DragMoveEvent | DragStartEvent): boolean {
    return event.operation.activatorEvent instanceof KeyboardEvent;
}
