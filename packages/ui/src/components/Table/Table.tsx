import {
    useEffect,
    useEffectEvent,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type CSSProperties,
    type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { Accessibility, Feedback } from '@dnd-kit/dom';
import {
    DragDropProvider,
    KeyboardSensor,
    PointerSensor,
    type DragDropManager,
    type DragEndEvent,
    type DragMoveEvent,
    type DragStartEvent,
} from '@dnd-kit/react';
import clsx from 'clsx';

import {
    ArrowDown,
    ArrowLeft,
    ArrowRight,
    ArrowUp,
    Columns3,
    Ellipsis,
    EyeOff,
    MoveHorizontal,
    Pin,
    PinOff,
    Search,
} from '@encore/icons';

import Button from '../Button/Button';
import Checkbox from '../Checkbox/Checkbox';
import Menu from '../Menu/Menu';
import MenuActions from '../MenuActions/MenuActions';
import MenuRow from '../MenuRow/MenuRow';
import Separator from '../Separator/Separator';
import Text from '../Text/Text';
import TextField from '../TextField/TextField';
import Tooltip from '../Tooltip/Tooltip';
import ScrollArea from '../ScrollArea/ScrollArea';
import { findShift, findTarget, lineSlots } from '../../helpers/reorder';
import TableHeaderCell from './TableHeaderCell';
import TableRowHandle from './TableRowHandle';
import {
    arrangeColumns,
    compareValues,
    moveColumn,
    pinColumn,
    placeColumn,
    selectRows,
    showColumn,
    toggleSort,
    type DataColumn,
    type PinSide,
    type SortDirection,
    type TableView,
} from './view';

export type { TableView } from './view';

const DEFAULT_WIDTH = 160;
const MIN_WIDTH = 48;
// A column that fits its content stops at this width, as one long cell would push the others out of view.
const FIT_WIDTH = 320;
// A header needs room past its label for its padding, its sort icon and its menu button.
const HEADER_SPACE = 56;
// A filter button takes one more small square in the header.
const FILTER_SPACE = 26;
// A row is as tall as its controls, and each control at the ends of a row takes a square.
const ROW_SIZES = { small: 32, medium: 40, large: 48 } as const;
// The handle that moves a row is a thin rail on the row's start edge, so it takes no square of its own.
const RAIL_SIZE = 12;

// A header drags from its label and free space, and its menu and resize handle keep the pointer.
// The keys pick up only a row handle, as Space and Enter also work the headers.
const SENSORS = [
    PointerSensor.configure({
        preventActivation: (event) =>
            event.target instanceof Element &&
            event.target.closest('[data-part="menu"], [data-part="resize"]') !==
                null,
    }),
    KeyboardSensor.configure({
        preventActivation: (event, source) =>
            !source.handle || event.target !== source.handle,
    }),
];
const ROW_KEYS: Record<string, number> = { ArrowUp: -1, ArrowDown: 1 };
type DragPlugins = NonNullable<
    ComponentProps<typeof DragDropProvider>['plugins']
>;
// The accessibility plugin makes each header a button, and the dropped column goes to its new place at once.
const PLUGINS: DragPlugins = (defaults) =>
    defaults
        .filter((plugin) => plugin !== Accessibility)
        .map((plugin) =>
            plugin === Feedback
                ? Feedback.configure({ dropAnimation: null })
                : plugin
        );

/** A column or a row on the move: the keys of its group with their sizes, and its place in the group. */
type Drag = {
    kind: 'column' | 'row';
    id: string;
    group: string[];
    sizes: number[];
    from: number;
    to: number;
    /** Where the group starts from the table's edge, or from the screen's edge for pinned columns, which don't scroll. */
    start: number;
    isPinned: boolean;
};

export type TableColumn<Row> = DataColumn<Row> & {
    /** The name of the column, in its header and its menus. */
    header: string;
    /** The content of a cell. Without one, the cell shows the value as text. */
    cell?: ((row: Row) => ReactNode) | undefined;
    /** Where the content sits across the cell, like `end` for numbers. */
    align?: 'start' | 'center' | 'end' | undefined;
    /** The width in pixels until a person resizes the column. */
    width?: number | undefined;
    minWidth?: number | undefined;
    /** Takes the space that the other columns leave, so the table fills its box. Without one, the row header or the first column does. */
    grow?: boolean | undefined;
    sortable?: boolean | undefined;
    /** Lets a person hide the column from its menu. */
    hideable?: boolean | undefined;
    /** Its cells name their rows, like a track title, so a screen reader reads one with each cell of its row. */
    rowHeader?: boolean | undefined;
};

export type TableProps<Row> = Omit<
    ComponentProps<'div'>,
    'children' | 'ref'
> & {
    /** The data of the table, one item for each row, in the order before any sort. */
    rows: readonly Row[];
    /** The columns, in order: what each one shows, its header and how it sorts, filters and sizes. */
    columns: readonly TableColumn<Row>[];
    /** A key that stays with a row when the rows change, like its ID. Selection and pinned rows use it. */
    getRowKey: (row: Row) => string;
    /** The name of a row in its checkbox and its menu button. Without one, the row header column gives it. */
    getRowLabel?: ((row: Row) => string) | undefined;
    /** The title of the table, which also names its scroll area. Without one, give the table an `aria-label`. */
    caption?: ReactNode;
    /** The arrangement, for a table that the parent controls, like one that the extension saves. */
    view?: TableView | undefined;
    /** The arrangement at first. */
    defaultView?: TableView | undefined;
    /** Called when a person sorts, filters, searches, moves, pins, hides or resizes. */
    onViewChange?: ((view: TableView) => void) | undefined;
    /** The height of a row and the size of its text and controls. */
    size?: 'small' | 'medium' | 'large';
    /** Shows the place of each row in a first column. */
    numbered?: boolean;
    /** Shows a search field above the table that finds rows by any searchable column. */
    searchable?: boolean;
    /** The name of the search field. */
    searchLabel?: string;
    /** Gives each header with a `filter` a filter button: a text field in the header, or a menu of its values. */
    filterable?: boolean;
    /** Gives each header a menu to sort, move, pin and hide its column, and to show hidden ones. */
    columnMenus?: boolean;
    /** Gives each header a handle that changes the width of its column. */
    resizable?: boolean;
    /** Shows a checkbox on each row and one that selects every row in view. */
    selectable?: boolean;
    /** The keys of the selected rows, for a selection that the parent controls. */
    selected?: readonly string[] | undefined;
    /** The keys of the rows that are selected at first. */
    defaultSelected?: readonly string[] | undefined;
    /** Called with the keys of the selected rows when a person selects or clears a row. */
    onSelectedChange?: ((keys: string[]) => void) | undefined;
    /** The rows of the menu at the end of each row: MenuRow, MenuGroup and Separator. Without it, rows have no menu. */
    renderRowMenu?: ((row: Row) => ReactNode) | undefined;
    /** Gives each row a handle that moves it, by a drag or the keys. It gets indices into `rows`. */
    onReorder?: ((from: number, to: number) => void) | undefined;
    /** What shows when no row is left after the filters and the search. */
    empty?: ReactNode;
};

/**
 * A table of rows that a person can sort, filter, search, select and arrange: columns move, pin to a side, hide
 * and resize, and rows pin to the top or the bottom. The arrangement is one JSON-safe view.
 */
export default function Table<Row>({
    rows,
    columns,
    getRowKey,
    getRowLabel,
    caption,
    view: controlledView,
    defaultView = {},
    onViewChange,
    size = 'medium',
    numbered = false,
    searchable = false,
    searchLabel = 'Search',
    filterable = false,
    columnMenus = true,
    resizable = true,
    selectable = false,
    selected: controlledSelected,
    defaultSelected = [],
    onSelectedChange,
    renderRowMenu,
    onReorder,
    empty = 'No results',
    className,
    style,
    'aria-label': label,
    'aria-labelledby': labelledBy,
    ...props
}: TableProps<Row>) {
    const tableId = useId();
    const captionId = `${tableId}-caption`;
    const moveHelpId = `${tableId}-move-help`;
    const scrollerRef = useRef<HTMLDivElement>(null);
    const tableRef = useRef<HTMLTableElement>(null);
    const [boxWidth, setBoxWidth] = useState(0);
    const [ownView, setOwnView] = useState(defaultView);
    const [ownSelected, setOwnSelected] = useState(defaultSelected);
    const [status, setStatus] = useState('');
    const [drag, setDrag] = useState<Drag | null>(null);
    const [sizes, setSizes] = useState<ColumnSizes>({ fits: {}, leasts: {} });
    // The drag events can come faster than renders, so they read the live drag.
    const dragNow = useRef<Drag | null>(null);
    const pointer = useRef<{ x: number; y: number } | null>(null);
    // A drag from the keys, which moves the dragged row itself.
    const keyManager = useRef<DragDropManager | null>(null);
    const focusAfter = useRef<HTMLElement | null>(null);
    const view = controlledView ?? ownView;
    const selected = new Set(controlledSelected ?? ownSelected);

    // The column that grows takes the space left in the box, which changes with the surface.
    useLayoutEffect(() => {
        const scroller = scrollerRef.current;
        if (!scroller) return;
        const read = () => setBoxWidth(Math.floor(scroller.clientWidth));
        read();
        const observer = new ResizeObserver(read);
        observer.observe(scroller);
        return () => observer.disconnect();
    }, []);

    const changeView = (next: TableView) => {
        setOwnView(next);
        onViewChange?.(next);
    };
    const changeSelected = (keys: string[]) => {
        setOwnSelected(keys);
        onSelectedChange?.(keys);
    };

    const ids = columns.map((column) => column.id);
    const groups = arrangeColumns(ids, view);
    const findColumn = (id: string) =>
        columns.filter((column) => column.id === id);
    const shown = [...groups.start, ...groups.middle, ...groups.end].flatMap(
        findColumn
    );
    const { top, body, bottom } = selectRows(rows, columns, view, getRowKey);
    // A cell can be taller than its row size, so each sticky row stays past the real rows before it.
    // The keys of the pinned rows that show, as rows can come and go with no change of table size.
    const pinnedKeys = [
        ...top.map(getRowKey),
        '|',
        ...bottom.map(getRowKey),
    ].join(' ');
    useLayoutEffect(() => {
        const table = tableRef.current;
        if (!table) return;
        const place = () => {
            stackRows(table.querySelectorAll(':scope > thead > tr'));
            stackRows(
                table.querySelectorAll(
                    ':scope > tbody > tr[data-pinned-row="top"]'
                ),
                table.tHead?.offsetHeight ?? 0
            );
            stackRows(
                [
                    ...table.querySelectorAll<HTMLElement>(
                        ':scope > tbody > tr[data-pinned-row="bottom"]'
                    ),
                ].reverse()
            );
        };
        place();
        const observer = new ResizeObserver(place);
        observer.observe(table);
        return () => observer.disconnect();
    }, [pinnedKeys]);

    const rowSize = ROW_SIZES[size];
    const buttonSize = size === 'large' ? 'medium' : 'small';
    const canReorder = onReorder !== undefined;
    const hasLead = canReorder || selectable || numbered;
    const hasRowMenu = renderRowMenu !== undefined;
    // A header holds the column picker, so the column menus don't each repeat it: the options header, or the number's.
    const hasLeadPicker = columnMenus && !hasRowMenu && numbered && !selectable;
    const hasPicker = (columnMenus && hasRowMenu) || hasLeadPicker;
    // The number and the checkbox share one square, and the rail of the handle lies over its start edge.
    const leadWidth =
        numbered || selectable ? rowSize : canReorder ? RAIL_SIZE : 0;
    const labelColumn =
        columns.find((column) => column.rowHeader) ?? columns[0];
    const labelRow =
        getRowLabel ?? ((row: Row) => String(labelColumn?.value(row) ?? ''));

    // Widths are numbers, so a pinned column knows how far from its side it stays.
    const leastWidth = (column: TableColumn<Row>) =>
        Math.max(column.minWidth ?? MIN_WIDTH, sizes.leasts[column.id] ?? 0);
    const baseWidth = (column: TableColumn<Row>) =>
        Math.max(
            leastWidth(column),
            view.widths?.[column.id] ??
                column.width ??
                sizes.fits[column.id] ??
                DEFAULT_WIDTH
        );
    const controlWidth = leadWidth + (hasRowMenu ? rowSize : 0);
    const fixedWidth = shown.reduce(
        (total, column) => total + baseWidth(column),
        controlWidth
    );
    // The spare space always goes to one column, so the widths drawn are the widths that the handles state.
    const grower =
        shown.find((column) => column.grow) ??
        shown.find((column) => column.rowHeader) ??
        shown[0];
    const spare = grower ? Math.max(0, boxWidth - fixedWidth) : 0;
    const widthOf = (column: TableColumn<Row>) =>
        baseWidth(column) + (column === grower ? spare : 0);
    const widthById = (id: string) =>
        findColumn(id).reduce((sum, column) => sum + widthOf(column), 0);
    const offsets = readOffsets(
        groups,
        widthById,
        leadWidth,
        hasRowMenu ? rowSize : 0
    );
    const pinOf = (id: string): PinSide | undefined => {
        if (groups.start.includes(id)) return 'start';
        if (groups.end.includes(id)) return 'end';
        return undefined;
    };
    const pinnedWidth = [...groups.start, ...groups.end].reduce(
        (sum, id) => sum + widthById(id),
        0
    );
    // Pins wider than half the table leave too little room to scroll, so they scroll too until the table widens.
    const isStuck = boxWidth === 0 || pinnedWidth <= boxWidth / 2;
    const stuckPinOf = (id: string) => (isStuck ? pinOf(id) : undefined);
    const isEdge = (id: string) =>
        isStuck && (groups.start.at(-1) === id || groups.end[0] === id);
    const placeStyle = (offset: number): CSSProperties => ({
        '--table-offset': `${offset}px`,
    });
    // The items between the two places slide by the dragged size, and the dragged column's cells show the gap.
    const shiftOf = (kind: Drag['kind'], id: string): number => {
        const index = drag?.kind === kind ? drag.group.indexOf(id) : -1;
        // A dragged row floats, so only a dragged column's cells move with the gap.
        const isFloating = kind === 'row' && index === drag?.from;
        if (!drag || index === -1 || isFloating) return 0;
        return findShift(index, drag.sizes, drag.from, drag.to);
    };
    const cellProps = (column: TableColumn<Row>) => ({
        style: {
            ...placeStyle(offsets.get(column.id) ?? 0),
            '--table-shift': `${shiftOf('column', column.id)}px`,
        },
        'data-gap':
            (drag?.kind === 'column' && drag.id === column.id) || undefined,
        'data-align': column.align ?? 'start',
        'data-pinned': stuckPinOf(column.id),
        'data-edge': isEdge(column.id) || undefined,
    });
    // The controls at each side draw the line to the scrolled columns when no column is pinned there.
    const isLeadEdge = !isStuck || groups.start.length === 0;
    const isTrailEdge = !isStuck || groups.end.length === 0;

    const changeDrag = (next: Drag | null) => {
        dragNow.current = next;
        setDrag(next);
    };
    // The window hears a key before dnd-kit, which listens on the document.
    const listenKeys = useRef<((event: KeyboardEvent) => void) | null>(null);
    const stopKeys = () => {
        if (listenKeys.current) {
            window.removeEventListener('keydown', listenKeys.current, {
                capture: true,
            });
        }
        listenKeys.current = null;
    };
    useEffect(() => stopKeys, []);
    const readColumnDrag = (
        table: HTMLTableElement,
        element: Element,
        id: string
    ): Drag | null => {
        const pin = pinOf(id);
        const group = groups[pin ?? 'middle'];
        const sizes = group.map(widthById);
        const from = group.indexOf(id);
        if (from === -1) return null;
        const before = sizes
            .slice(0, from)
            .reduce((sum, size) => sum + size, 0);
        const origin = pin && isStuck ? 0 : table.getBoundingClientRect().left;
        return {
            kind: 'column',
            id,
            group,
            sizes,
            from,
            to: from,
            start: element.getBoundingClientRect().left - before - origin,
            isPinned: pin !== undefined && isStuck,
        };
    };
    // The body rows are the rows that aren't pinned, in the order that they show.
    const readRowDrag = (table: HTMLTableElement, id: string): Drag | null => {
        const group = body.map(getRowKey);
        const from = group.indexOf(id);
        const lines = [...(table.tBodies[0]?.rows ?? [])].filter(
            (line) => !line.hasAttribute('data-pinned-row')
        );
        const first = lines[0];
        if (from === -1 || !first || lines.length !== group.length) return null;
        return {
            kind: 'row',
            id,
            group,
            sizes: lines.map((line) => line.getBoundingClientRect().height),
            from,
            to: from,
            start:
                first.getBoundingClientRect().top -
                table.getBoundingClientRect().top,
            isPinned: false,
        };
    };
    const pickUp = (event: DragStartEvent, manager: DragDropManager) => {
        const source = event.operation.source;
        const table = tableRef.current;
        if (!source?.element || !table) return;
        const id = String(source.id);
        const next =
            source.type === 'row'
                ? readRowDrag(table, id)
                : readColumnDrag(table, source.element, id);
        if (!next) return;
        changeDrag(next);
        if (next.kind !== 'row') return;
        clipRow(source.element);
        const handle = source.handle;
        focusAfter.current =
            handle instanceof HTMLElement && handle === document.activeElement
                ? handle
                : null;
        setStatus(`Picked up row ${next.from + 1} of ${next.group.length}.`);
        if (!(event.operation.activatorEvent instanceof KeyboardEvent)) return;
        keyManager.current = manager;
        const listener = (key: KeyboardEvent) => {
            const step = ROW_KEYS[key.key];
            const move = dragNow.current;
            if (step === undefined || !move) return;
            key.preventDefault();
            key.stopImmediatePropagation();
            aim(Math.min(move.group.length - 1, Math.max(0, move.to + step)));
        };
        listenKeys.current = listener;
        window.addEventListener('keydown', listener, { capture: true });
    };
    // The gap moves to a new place, and for a row the status says where it lands.
    const aim = (to: number) => {
        const move = dragNow.current;
        if (!move || to === move.to) return;
        const next = { ...move, to };
        changeDrag(next);
        if (move.kind !== 'row') return;
        floatOver(next);
        setStatus(
            to === move.from
                ? `Back at position ${move.from + 1}.`
                : `Over position ${to + 1} of ${move.group.length}.`
        );
    };
    // A row from the keys floats over the gap, as a row from a pointer floats under the pointer.
    const floatOver = (move: Drag) => {
        const manager = keyManager.current;
        const table = tableRef.current;
        const slot = lineSlots(move.sizes, move.from, move.to)[move.to];
        if (!manager || !table || !slot) return;
        const top = table.getBoundingClientRect().top + move.start;
        manager.actions.move({
            to: {
                x: manager.dragOperation.position.current.x,
                y: top + slot.start + slot.size / 2,
            },
            propagate: false,
        });
    };
    // The slots are the group's places with the gap at its target, so a point that rests in the gap never moves it.
    const placeAt = (x: number, y: number) => {
        const move = dragNow.current;
        const table = tableRef.current;
        if (!move || !table) return;
        const box = table.getBoundingClientRect();
        const isRow = move.kind === 'row';
        const origin = move.isPinned ? 0 : isRow ? box.top : box.left;
        const along = (isRow ? y : x) - origin - move.start;
        const slots = lineSlots(move.sizes, move.from, move.to);
        aim(findTarget({ along, across: 0.5 }, slots, move.to));
    };
    const follow = (event: DragMoveEvent) => {
        if (keyManager.current) return;
        // dnd-kit sends the move before it updates the position, so the event holds the new point.
        const last = event.operation.position.current;
        const x = event.to?.x ?? last.x + (event.by?.x ?? 0);
        const y = event.to?.y ?? last.y + (event.by?.y ?? 0);
        pointer.current = { x, y };
        placeAt(x, y);
    };
    // A scroll under a still pointer moves the table, so the target is found again.
    useEffect(() => {
        const scroller = scrollerRef.current;
        if (!drag || keyManager.current || !scroller) return;
        const placeAgain = () => {
            if (pointer.current) placeAt(pointer.current.x, pointer.current.y);
        };
        scroller.addEventListener('scroll', placeAgain, { passive: true });
        return () => scroller.removeEventListener('scroll', placeAgain);
    });
    // WebKit keeps a running slide after its transition is gone, so the drop stops it.
    useLayoutEffect(() => {
        if (drag) return;
        for (const animation of tableRef.current?.getAnimations({
            subtree: true,
        }) ?? []) {
            if (
                animation instanceof CSSTransition &&
                animation.transitionProperty === 'translate'
            ) {
                animation.cancel();
            }
        }
    }, [drag]);
    const drop = (event: DragEndEvent) => {
        const move = dragNow.current;
        const lifted = event.operation.source?.element;
        if (lifted instanceof HTMLElement)
            lifted.style.removeProperty('clip-path');
        changeDrag(null);
        stopKeys();
        keyManager.current = null;
        pointer.current = null;
        if (!move) return;
        const isMoved = !event.canceled && move.to !== move.from;
        const target = move.group[move.to];
        if (move.kind === 'column') {
            if (!isMoved || !target) return;
            const side = move.to > move.from ? 'after' : 'before';
            changeView(placeColumn(ids, view, move.id, target, side));
            return;
        }
        setStatus(
            event.canceled
                ? `Move cancelled. The row stays at position ${move.from + 1}.`
                : `Dropped at position ${move.to + 1} of ${move.group.length}.`
        );
        // dnd-kit puts the row back after the drop, so focus goes back to its handle a frame later.
        const handle = focusAfter.current;
        focusAfter.current = null;
        if (handle) requestAnimationFrame(() => handle.focus());
        if (!isMoved || !target) return;
        const indexOf = (key: string) =>
            rows.findIndex((row) => getRowKey(row) === key);
        onReorder?.(indexOf(move.id), indexOf(target));
    };
    // The order of the rows shows only while no sort, filter or search changes it.
    const hasFilters = Object.values(view.filters ?? {}).some(
        (value) => value !== ''
    );
    const blocked = view.sort
        ? 'Clear the sort to move rows'
        : hasFilters
          ? 'Clear the filters to move rows'
          : view.search
            ? 'Clear the search to move rows'
            : undefined;

    const countRows = (next: TableView) =>
        selectRows(rows, columns, next, getRowKey).body.length;
    const sortBy = (
        column: TableColumn<Row>,
        direction?: SortDirection | undefined
    ) => {
        const next = direction
            ? { ...view, sort: { column: column.id, direction } }
            : toggleSort(view, column.id);
        changeView(next);
        setStatus(`Sorted by ${column.header}, ${next.sort?.direction}`);
    };
    const clearSort = () => {
        changeView({ ...view, sort: undefined });
        setStatus('Not sorted');
    };
    // A column with no width fits when the view forgets its width, and one with a width takes its measured fit.
    const fitColumn = (column: TableColumn<Row>) => {
        const widths = Object.fromEntries(
            Object.entries(view.widths ?? {}).filter(([id]) => id !== column.id)
        );
        if (column.width === undefined) {
            changeView({ ...view, widths });
            return;
        }
        const fit = sizes.fits[column.id] ?? column.width;
        changeView({ ...view, widths: { ...widths, [column.id]: fit } });
    };
    const filterBy = (next: TableView) => {
        changeView(next);
        const count = countRows(next);
        setStatus(`${count} ${count === 1 ? 'row' : 'rows'}`);
    };
    // A hidden column takes its menu with it, so focus goes to the table and doesn't fall to the page.
    const setShown = (id: string, isShown: boolean) => {
        flushSync(() => changeView(showColumn(view, id, isShown)));
        if (document.activeElement === document.body) {
            scrollerRef.current?.focus();
        }
    };

    const shownKeys = [...top, ...body, ...bottom].map(getRowKey);
    // The columns fit the rows that show, so they measure again when those rows or the columns change.
    const measureSizes = useEffectEvent(() => {
        const table = tableRef.current;
        if (!table) return;
        const next = measureColumns(
            table,
            shown.map((column) => column.id),
            Number(hasLead)
        );
        setSizes((last) => ({
            fits: { ...last.fits, ...next.fits },
            leasts: { ...last.leasts, ...next.leasts },
        }));
    });
    const fitKey = [
        size,
        ...shown.map((column) => column.id),
        ...shownKeys,
    ].join('\n');
    useLayoutEffect(() => {
        measureSizes();
    }, [fitKey]);
    const selectedCount = shownKeys.filter((key) => selected.has(key)).length;
    const isAllSelected =
        shownKeys.length > 0 && selectedCount === shownKeys.length;
    const selectAll = (checked: boolean) => {
        const others = [...selected].filter((key) => !shownKeys.includes(key));
        changeSelected(checked ? [...others, ...shownKeys] : others);
    };
    const selectRow = (key: string, checked: boolean) => {
        const others = [...selected].filter((other) => other !== key);
        changeSelected(checked ? [...others, key] : others);
    };

    const columnPicker = columns.map((column) => {
        const isShown = !(view.hidden ?? []).includes(column.id);
        // A hidden column can always come back, even one that a person can't hide.
        const isLocked =
            isShown && (column.hideable === false || shown.length === 1);
        return (
            <MenuRow
                key={column.id}
                checked={isShown}
                disabled={isLocked}
                onCheckedChange={(checked) => setShown(column.id, checked)}
            >
                {column.header}
            </MenuRow>
        );
    });

    const renderColumnMenu = (column: TableColumn<Row>) => {
        if (!columnMenus) return null;
        const pin = pinOf(column.id);
        const group = groups[pin ?? 'middle'];
        const place = group.indexOf(column.id);
        const isSortable = column.sortable !== false;
        const canHide = column.hideable !== false && shown.length > 1;
        const sorted =
            view.sort?.column === column.id ? view.sort.direction : undefined;
        return (
            <>
                {/* The frequent actions sit side by side, and each names itself in a tooltip. */}
                <MenuActions aria-label="Column actions">
                    {/* A second choice of the checked sort clears it, so the menu needs no row to clear it. */}
                    {isSortable && (
                        <>
                            <Tooltip label="Sort ascending">
                                <MenuRow
                                    icon={<ArrowUp />}
                                    checked={sorted === 'ascending'}
                                    onCheckedChange={(checked) =>
                                        checked
                                            ? sortBy(column, 'ascending')
                                            : clearSort()
                                    }
                                >
                                    Sort ascending
                                </MenuRow>
                            </Tooltip>
                            <Tooltip label="Sort descending">
                                <MenuRow
                                    icon={<ArrowDown />}
                                    checked={sorted === 'descending'}
                                    onCheckedChange={(checked) =>
                                        checked
                                            ? sortBy(column, 'descending')
                                            : clearSort()
                                    }
                                >
                                    Sort descending
                                </MenuRow>
                            </Tooltip>
                        </>
                    )}
                    <Tooltip label="Move left">
                        <MenuRow
                            icon={<ArrowLeft />}
                            disabled={place <= 0}
                            onClick={() =>
                                changeView(moveColumn(ids, view, column.id, -1))
                            }
                        >
                            Move left
                        </MenuRow>
                    </Tooltip>
                    <Tooltip label="Move right">
                        <MenuRow
                            icon={<ArrowRight />}
                            disabled={place === group.length - 1}
                            onClick={() =>
                                changeView(moveColumn(ids, view, column.id, 1))
                            }
                        >
                            Move right
                        </MenuRow>
                    </Tooltip>
                    <Tooltip
                        label={
                            pin === undefined ? 'Pin column' : 'Unpin column'
                        }
                    >
                        <MenuRow
                            icon={<Pin />}
                            pressed={pin !== undefined}
                            pressedLabel="Unpin column"
                            pressedIcon={<PinOff />}
                            onPressedChange={(next) =>
                                changeView(
                                    pinColumn(
                                        view,
                                        column.id,
                                        next ? 'start' : null
                                    )
                                )
                            }
                        >
                            Pin column
                        </MenuRow>
                    </Tooltip>
                </MenuActions>
                <MenuRow
                    icon={<MoveHorizontal />}
                    onClick={() => fitColumn(column)}
                >
                    Fit to content
                </MenuRow>
                <MenuRow
                    icon={<EyeOff />}
                    disabled={!canHide}
                    onClick={() => setShown(column.id, false)}
                >
                    Hide column
                </MenuRow>
                {!hasPicker && (
                    <MenuRow icon={<Columns3 />} content={columnPicker}>
                        Columns
                    </MenuRow>
                )}
            </>
        );
    };

    const pickerMenu = (
        <Menu
            trigger={
                <Button
                    variant="tertiary"
                    size={buttonSize}
                    icon={<Columns3 />}
                    aria-label="Columns"
                />
            }
        >
            {columnPicker}
        </Menu>
    );
    const renderLead = (content: ReactNode, Cell: 'td' | 'th' = 'td') =>
        hasLead && (
            <Cell
                data-pinned="start"
                data-control
                data-edge={isLeadEdge || undefined}
                style={placeStyle(0)}
                {...(Cell === 'th' && { scope: 'col' })}
            >
                {content}
            </Cell>
        );
    const renderTrail = (content: ReactNode, Cell: 'td' | 'th' = 'td') =>
        hasRowMenu && (
            <Cell
                data-pinned="end"
                data-control
                data-edge={isTrailEdge || undefined}
                style={placeStyle(0)}
                {...(Cell === 'th' && { scope: 'col' })}
            >
                {content}
            </Cell>
        );

    const renderRow = (row: Row, place: number, pinned?: 'top' | 'bottom') => {
        const key = getRowKey(row);
        const rowLabel = labelRow(row);
        const isSelected = selected.has(key);
        const tableRow = (
            <tr
                key={key}
                data-selected={isSelected || undefined}
                data-pinned-row={pinned}
                style={{ '--table-row-shift': `${shiftOf('row', key)}px` }}
            >
                {renderLead(
                    // The controls take the number's place only in a row that has a control to show.
                    <div
                        data-part="lead"
                        data-rail={canReorder || undefined}
                        data-swap={(numbered && selectable) || undefined}
                    >
                        {numbered && (
                            <Text inline data-part="number">
                                {place}
                            </Text>
                        )}
                        {/* A pinned row keeps its place, so it has no handle. */}
                        {canReorder && !pinned && (
                            <TableRowHandle
                                rowKey={key}
                                label={rowLabel}
                                size={buttonSize}
                                blocked={blocked}
                                describedBy={moveHelpId}
                            />
                        )}
                        <div data-part="controls">
                            {selectable && (
                                <Checkbox
                                    aria-label={`Select ${rowLabel}`}
                                    checked={isSelected}
                                    onCheckedChange={(checked) =>
                                        selectRow(key, checked)
                                    }
                                />
                            )}
                        </div>
                    </div>
                )}
                {shown.map((column) => {
                    const content = column.cell ? (
                        column.cell(row)
                    ) : (
                        <Text inline>{String(column.value(row) ?? '')}</Text>
                    );
                    if (column.rowHeader) {
                        return (
                            <th
                                key={column.id}
                                scope="row"
                                {...cellProps(column)}
                            >
                                {content}
                            </th>
                        );
                    }
                    return (
                        <td key={column.id} {...cellProps(column)}>
                            {content}
                        </td>
                    );
                })}
                {renderTrail(
                    <Menu
                        align="end"
                        trigger={
                            <Button
                                variant="tertiary"
                                size={buttonSize}
                                icon={<Ellipsis />}
                                aria-label={`More options for ${rowLabel}`}
                            />
                        }
                    >
                        {renderRowMenu?.(row)}
                    </Menu>
                )}
            </tr>
        );
        if (!renderRowMenu) return tableRow;
        // A right click on the row opens the rows of its More button.
        return (
            <Menu key={key} openOn="contextmenu" trigger={tableRow}>
                {renderRowMenu(row)}
            </Menu>
        );
    };

    const columnCount = Number(hasLead) + shown.length + Number(hasRowMenu);
    // Pinned rows skip the filters, so the empty text shows when no other row is left.
    const isEmpty = body.length === 0;
    const optionsOf = (column: TableColumn<Row>) =>
        [...new Set(rows.map((row) => String(column.value(row) ?? '')))]
            .filter((value) => value !== '')
            .sort(compareValues);

    return (
        <div
            {...props}
            className={clsx('table', className)}
            data-size={size}
            style={{
                '--table-row-size': `${rowSize}px`,
                '--table-rail-size': `${RAIL_SIZE}px`,
                '--table-box-size': `${boxWidth}px`,
                ...style,
            }}
        >
            {searchable && (
                <TextField
                    size={buttonSize}
                    aria-label={searchLabel}
                    placeholder={searchLabel}
                    data-part="search"
                    start={<Search aria-hidden />}
                    end={<TextField.Clear label="Clear the search" />}
                    value={view.search ?? ''}
                    onChange={(event) =>
                        filterBy({ ...view, search: event.target.value })
                    }
                />
            )}
            {/* The region scrolls, so a person with only a keyboard can focus it and scroll it. */}
            <ScrollArea
                viewportRef={scrollerRef}
                orientation="both"
                aria-label={label}
                aria-labelledby={
                    labelledBy ??
                    (caption === undefined ? undefined : captionId)
                }
                data-part="scroller"
            >
                <DragDropProvider
                    sensors={SENSORS}
                    plugins={PLUGINS}
                    onDragStart={pickUp}
                    onDragMove={follow}
                    onDragEnd={drop}
                >
                    <table
                        ref={tableRef}
                        aria-label={label}
                        aria-labelledby={labelledBy}
                        style={{ inlineSize: fixedWidth + spare }}
                        data-dragging={drag ? '' : undefined}
                    >
                        {caption !== undefined && (
                            <caption id={captionId}>{caption}</caption>
                        )}
                        <colgroup>
                            {hasLead && (
                                <col style={{ inlineSize: leadWidth }} />
                            )}
                            {shown.map((column) => (
                                <col
                                    key={column.id}
                                    style={{ inlineSize: widthOf(column) }}
                                />
                            ))}
                            {hasRowMenu && (
                                <col style={{ inlineSize: rowSize }} />
                            )}
                        </colgroup>
                        <thead>
                            <tr>
                                {renderLead(
                                    <div
                                        data-part="lead"
                                        data-rail={canReorder || undefined}
                                    >
                                        {!selectable && (
                                            <Text inline data-part="number">
                                                {numbered && !hasLeadPicker && (
                                                    <span aria-hidden>#</span>
                                                )}
                                                <span className="sr-only">
                                                    {numbered
                                                        ? 'Number'
                                                        : 'Move'}
                                                </span>
                                            </Text>
                                        )}
                                        <div data-part="controls">
                                            {hasLeadPicker && pickerMenu}
                                            {selectable && (
                                                <Checkbox
                                                    aria-label="Select all rows"
                                                    checked={isAllSelected}
                                                    indeterminate={
                                                        selectedCount > 0 &&
                                                        !isAllSelected
                                                    }
                                                    onCheckedChange={selectAll}
                                                />
                                            )}
                                        </div>
                                    </div>,
                                    'th'
                                )}
                                {shown.map((column) => {
                                    const { style: cellStyle } =
                                        cellProps(column);
                                    const isSorted =
                                        view.sort?.column === column.id;
                                    return (
                                        <TableHeaderCell
                                            key={column.id}
                                            columnId={column.id}
                                            header={column.header}
                                            align={column.align ?? 'start'}
                                            sort={
                                                isSorted
                                                    ? view.sort?.direction
                                                    : undefined
                                            }
                                            sortable={column.sortable !== false}
                                            menu={renderColumnMenu(column)}
                                            // The column that grows fills the box, so a handle on it could not change its width.
                                            resizable={
                                                resizable && column !== grower
                                            }
                                            width={widthOf(column)}
                                            minWidth={leastWidth(column)}
                                            buttonSize={buttonSize}
                                            style={cellStyle}
                                            pinned={pinOf(column.id)}
                                            stuck={isStuck}
                                            edge={isEdge(column.id)}
                                            onSort={() => sortBy(column)}
                                            onFit={() => fitColumn(column)}
                                            filter={
                                                filterable && column.filter
                                                    ? {
                                                          kind: column.filter,
                                                          value:
                                                              view.filters?.[
                                                                  column.id
                                                              ] ?? '',
                                                          options:
                                                              column.filter ===
                                                              'options'
                                                                  ? optionsOf(
                                                                        column
                                                                    )
                                                                  : [],
                                                          onValueChange: (
                                                              value
                                                          ) =>
                                                              filterBy({
                                                                  ...view,
                                                                  filters: {
                                                                      ...view.filters,
                                                                      [column.id]:
                                                                          value,
                                                                  },
                                                              }),
                                                      }
                                                    : undefined
                                            }
                                            onResize={(width) =>
                                                changeView({
                                                    ...view,
                                                    widths: {
                                                        ...view.widths,
                                                        [column.id]: width,
                                                    },
                                                })
                                            }
                                        />
                                    );
                                })}
                                {renderTrail(
                                    hasPicker ? (
                                        pickerMenu
                                    ) : (
                                        <span className="sr-only">Options</span>
                                    ),
                                    'th'
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {top.map((row, index) =>
                                renderRow(row, index + 1, 'top')
                            )}
                            {body.map((row, index) =>
                                renderRow(row, top.length + index + 1)
                            )}
                            {isEmpty && (
                                <tr>
                                    <td colSpan={columnCount} data-part="empty">
                                        <Text>{empty}</Text>
                                    </td>
                                </tr>
                            )}
                            {bottom.map((row, index) =>
                                renderRow(
                                    row,
                                    top.length + body.length + index + 1,
                                    'bottom'
                                )
                            )}
                        </tbody>
                    </table>
                </DragDropProvider>
            </ScrollArea>
            {/* One message for each sort or filter, as an aria-live table would read every row. */}
            <span role="status" className="sr-only">
                {status}
            </span>
            {canReorder && (
                <Text render={<p id={moveHelpId} hidden />}>
                    Press Space or Enter to pick up the row. Move it with the
                    arrow keys, then press Space or Enter to drop it, or Escape
                    to cancel.
                </Text>
            )}
        </div>
    );
}

// The lifted row leaves the scroll area, so a clip hides the columns that the area scrolls out of view.
function clipRow(row: Element) {
    const viewport = row.closest('[data-part="viewport"]');
    if (!(row instanceof HTMLElement) || !viewport) return;
    const area = viewport.getBoundingClientRect();
    const box = row.getBoundingClientRect();
    const start = Math.max(0, area.left - box.left);
    const end = Math.max(0, box.right - area.right);
    row.style.clipPath = `inset(0 ${end}px 0 ${start}px)`;
}

type ColumnSizes = {
    /** The width of each column's widest cell, up to the fit width. */
    fits: Record<string, number>;
    /** The width that each header needs to show its label and its buttons. */
    leasts: Record<string, number>;
};

// The browser's auto layout sizes each column to its widest cell, so the table takes it before the paint.
function measureColumns(
    table: HTMLTableElement,
    ids: readonly string[],
    skip: number
): ColumnSizes {
    const head = table.tHead?.rows[0];
    if (!head) return { fits: {}, leasts: {} };
    const cols = [
        ...table.querySelectorAll<HTMLElement>(':scope > colgroup > col'),
    ];
    // The empty text is as wide as its box, not its content.
    const others = [
        table.querySelector<HTMLElement>('[data-part="empty"]')?.parentElement,
    ].filter((row) => row instanceof HTMLElement);
    const { tableLayout, inlineSize } = table.style;
    const savedCols = cols.map((col) => col.style.inlineSize);
    table.style.tableLayout = 'auto';
    table.style.inlineSize = 'max-content';
    cols.forEach((col) => col.style.removeProperty('inline-size'));
    others.forEach((row) => (row.style.display = 'none'));
    const fits: Record<string, number> = {};
    const leasts: Record<string, number> = {};
    ids.forEach((id, index) => {
        const cell = head.cells[skip + index];
        if (!cell) return;
        const label = cell.querySelector('[data-part="label"]');
        // A header with its filter field open shows no label, so the column keeps its last sizes.
        if (!label) return;
        const filterSpace = cell.querySelector('[data-part="filter"]')
            ? FILTER_SPACE
            : 0;
        leasts[id] = Math.ceil(label.scrollWidth + HEADER_SPACE + filterSpace);
        fits[id] = Math.min(
            FIT_WIDTH,
            Math.ceil(cell.getBoundingClientRect().width)
        );
    });
    table.style.tableLayout = tableLayout;
    table.style.inlineSize = inlineSize;
    cols.forEach((col, index) => {
        col.style.inlineSize = savedCols[index] ?? '';
    });
    others.forEach((row) => row.style.removeProperty('display'));
    return { fits, leasts };
}

// Pinned columns stay a fixed distance from their side: past the controls and the pinned columns before them.
function readOffsets(
    groups: { start: string[]; end: string[] },
    widthOf: (id: string) => number,
    leadWidth: number,
    trailWidth: number
): Map<string, number> {
    const offsets = new Map<string, number>();
    groups.start.reduce((offset, id) => {
        offsets.set(id, offset);
        return offset + widthOf(id);
    }, leadWidth);
    [...groups.end].reverse().reduce((offset, id) => {
        offsets.set(id, offset);
        return offset + widthOf(id);
    }, trailWidth);
    return offsets;
}

function stackRows(rows: Iterable<HTMLElement>, start = 0): void {
    let offset = start;
    for (const row of rows) {
        row.style.setProperty('--table-row-start', `${offset}px`);
        offset += row.offsetHeight;
    }
}
