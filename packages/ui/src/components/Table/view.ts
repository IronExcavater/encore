export type SortDirection = 'ascending' | 'descending';

/** A side of the table that a column can stay on while the rest scrolls. */
export type PinSide = 'start' | 'end';

/** The value of a cell that a Table sorts, filters and searches by. */
export type CellValue = string | number | null | undefined;

/**
 * How a person has arranged a Table: the order, width, pins and visibility of its columns, the sort, the filters
 * and the search. It is JSON-safe, so the extension can save it in storage.
 */
export type TableView = {
    /** Column IDs in the order they show. Columns it leaves out come after, in their own order. */
    order?: string[] | undefined;
    /** IDs of the columns that don't show. */
    hidden?: string[] | undefined;
    /** IDs of the columns that stay at each side while the rest scroll across. */
    pinned?:
        | { start?: string[] | undefined; end?: string[] | undefined }
        | undefined;
    /** The width of a column in pixels, by its ID, after a person resizes it. */
    widths?: Record<string, number> | undefined;
    sort?: { column: string; direction: SortDirection } | undefined;
    /** The filter text of a column, by its ID. An options filter holds the chosen value. */
    filters?: Record<string, string> | undefined;
    search?: string | undefined;
    /** Keys of the rows that stay at the top or the bottom while the rest scroll, and that filters skip. */
    pinnedRows?:
        | { top?: string[] | undefined; bottom?: string[] | undefined }
        | undefined;
};

/** What the view needs to know of a column to sort, filter and search the rows. */
export type DataColumn<Row> = {
    id: string;
    /** The value that the column sorts, filters and searches by, like a duration in seconds for a cell that shows `3:05`. */
    value: (row: Row) => CellValue;
    /** How the filter row filters the column: by text in the value, or by one of its values. */
    filter?: 'text' | 'options' | undefined;
    /** Lets the search find a row by this column. */
    searchable?: boolean | undefined;
};

export type ColumnGroups = { start: string[]; middle: string[]; end: string[] };

export type RowGroups<Row> = { top: Row[]; body: Row[]; bottom: Row[] };

// Numbers in text sort by value, so "Track 2" comes before "Track 10".
const COLLATOR = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: 'base',
});

/** Puts column IDs in the view's order. IDs that the order leaves out come after, and unknown IDs drop out. */
export function orderColumns(
    ids: readonly string[],
    order: readonly string[] = []
): string[] {
    const known = order.filter((id) => ids.includes(id));
    return [...known, ...ids.filter((id) => !known.includes(id))];
}

/** Splits the shown columns into the start that stays, the middle that scrolls and the end that stays. */
export function arrangeColumns(
    ids: readonly string[],
    view: TableView
): ColumnGroups {
    const hidden = view.hidden ?? [];
    const start = view.pinned?.start ?? [];
    const end = view.pinned?.end ?? [];
    const shown = orderColumns(ids, view.order).filter(
        (id) => !hidden.includes(id)
    );
    return {
        start: shown.filter((id) => start.includes(id)),
        middle: shown.filter((id) => !start.includes(id) && !end.includes(id)),
        end: shown.filter((id) => end.includes(id)),
    };
}

/** Moves a column one place toward the start or the end, past the next shown column of its group. */
export function moveColumn(
    ids: readonly string[],
    view: TableView,
    id: string,
    step: -1 | 1
): TableView {
    const groups = Object.values(arrangeColumns(ids, view));
    const group = groups.find((columns) => columns.includes(id)) ?? [];
    const neighbour = group[group.indexOf(id) + step];
    if (neighbour === undefined) return view;
    return placeColumn(
        ids,
        view,
        id,
        neighbour,
        step === 1 ? 'after' : 'before'
    );
}

/** Puts a column just before or after another one, as a drop does. */
export function placeColumn(
    ids: readonly string[],
    view: TableView,
    id: string,
    target: string,
    side: 'before' | 'after'
): TableView {
    if (id === target) return view;
    const order = orderColumns(ids, view.order).filter((other) => other !== id);
    const index = order.indexOf(target);
    if (index === -1) return view;
    order.splice(side === 'after' ? index + 1 : index, 0, id);
    return { ...view, order };
}

/** Pins a column to a side in place of any other pin, or with `null` lets it scroll again. */
export function pinColumn(
    view: TableView,
    id: string,
    side: PinSide | null
): TableView {
    // One pinned column keeps room to scroll in a narrow table, so a new pin replaces the others.
    if (side !== null) {
        return {
            ...view,
            pinned: {
                start: side === 'start' ? [id] : [],
                end: side === 'end' ? [id] : [],
            },
        };
    }
    const start = (view.pinned?.start ?? []).filter((other) => other !== id);
    const end = (view.pinned?.end ?? []).filter((other) => other !== id);
    return { ...view, pinned: { start, end } };
}

/** Shows or hides a column. */
export function showColumn(
    view: TableView,
    id: string,
    shown: boolean
): TableView {
    const hidden = (view.hidden ?? []).filter((other) => other !== id);
    return { ...view, hidden: shown ? hidden : [...hidden, id] };
}

/** Sorts by a column, up at first and the other way on each repeat, as the sortable table pattern says. */
export function toggleSort(view: TableView, column: string): TableView {
    const isUp =
        view.sort?.column === column && view.sort.direction === 'ascending';
    return {
        ...view,
        sort: { column, direction: isUp ? 'descending' : 'ascending' },
    };
}

/** Compares two values: numbers by size, text by the person's language with numbers in it by value. */
export function compareValues(a: CellValue, b: CellValue): number {
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return COLLATOR.compare(String(a ?? ''), String(b ?? ''));
}

/**
 * Splits the rows into the pinned top, the body and the pinned bottom. The body goes through the filters, the
 * search and the sort, and pinned rows keep the order of their keys.
 */
export function selectRows<Row>(
    rows: readonly Row[],
    columns: readonly DataColumn<Row>[],
    view: TableView,
    getKey: (row: Row) => string
): RowGroups<Row> {
    const byKey = new Map(rows.map((row) => [getKey(row), row]));
    const pick = (keys: readonly string[] = []) =>
        keys.flatMap((key) => byKey.get(key) ?? []);
    const top = pick(view.pinnedRows?.top);
    const bottom = pick(view.pinnedRows?.bottom);
    const pinned = new Set<Row>([...top, ...bottom]);

    const tests = [
        ...readFilters(columns, view.filters),
        ...readSearch(columns, view.search),
    ];
    const body = rows.filter(
        (row) => !pinned.has(row) && tests.every((test) => test(row))
    );
    return { top, body: sortRows(body, columns, view.sort), bottom };
}

type RowTest<Row> = (row: Row) => boolean;

function readFilters<Row>(
    columns: readonly DataColumn<Row>[],
    filters: Record<string, string> = {}
): RowTest<Row>[] {
    return columns.flatMap((column) => {
        const filter = filters[column.id] ?? '';
        // An option is a whole value, so only a text filter drops the spaces at its ends.
        if (column.filter === 'options' && filter !== '') {
            return [(row: Row) => String(column.value(row) ?? '') === filter];
        }
        const query = filter.trim();
        if (column.filter !== 'text' || query === '') return [];
        return [(row: Row) => contains(column.value(row), query)];
    });
}

function readSearch<Row>(
    columns: readonly DataColumn<Row>[],
    search = ''
): RowTest<Row>[] {
    const query = search.trim();
    if (query === '') return [];
    const searched = columns.filter((column) => column.searchable !== false);
    return [
        (row: Row) =>
            searched.some((column) => contains(column.value(row), query)),
    ];
}

function contains(value: CellValue, query: string): boolean {
    return String(value ?? '')
        .toLocaleLowerCase()
        .includes(query.toLocaleLowerCase());
}

// Empty values go last in both directions, so a sort never starts with blank rows.
function sortRows<Row>(
    rows: Row[],
    columns: readonly DataColumn<Row>[],
    sort: TableView['sort']
): Row[] {
    const column = columns.find((other) => other.id === sort?.column);
    if (!column || !sort) return rows;
    const factor = sort.direction === 'ascending' ? 1 : -1;
    const values = new Map(rows.map((row) => [row, column.value(row)]));
    return rows.sort((a, b) => {
        const first = values.get(a);
        const second = values.get(b);
        const emptyOrder = Number(isEmpty(first)) - Number(isEmpty(second));
        if (emptyOrder !== 0) return emptyOrder;
        return factor * compareValues(first, second);
    });
}

function isEmpty(value: CellValue): boolean {
    return value === null || value === undefined || value === '';
}
