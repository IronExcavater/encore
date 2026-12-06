import {
    useId,
    useRef,
    type CSSProperties,
    type DragEvent,
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
} from 'react';

import { ArrowUp, ChevronDown } from '@encore/icons';

import Button from '../Button/Button';
import Menu from '../Menu/Menu';
import Text from '../Text/Text';
import type { SortDirection } from './view';

const KEY_STEP = 8;
const LARGE_KEY_STEP = KEY_STEP * 5;
// The data of a drag names the table too, so a column can't drop on another table.
const DRAG_TYPE = 'application/x-table-column';

export type TableHeaderCellProps = {
    tableId: string;
    columnId: string;
    header: string;
    align: 'start' | 'center' | 'end';
    sort: SortDirection | undefined;
    sortable: boolean;
    /** The rows of the column menu, or nothing for a header without one. */
    menu: ReactNode;
    resizable: boolean;
    width: number;
    minWidth: number;
    buttonSize: 'small' | 'medium';
    className?: string | undefined;
    style?: CSSProperties | undefined;
    pinned?: 'start' | 'end' | undefined;
    edge?: boolean | undefined;
    onSort: () => void;
    onResize: (width: number) => void;
    onPlace: (column: string, side: 'before' | 'after') => void;
};

/** A column header of a Table: the sort button, the column menu, the resize handle and the place where a drag drops. */
export default function TableHeaderCell({
    tableId,
    columnId,
    header,
    align,
    sort,
    sortable,
    menu,
    resizable,
    width,
    minWidth,
    buttonSize,
    className,
    style,
    pinned,
    edge = false,
    onSort,
    onResize,
    onPlace,
}: TableHeaderCellProps) {
    const labelId = useId();
    const drag = useRef<{ pointerId: number; x: number; from: number } | null>(
        null
    );

    const startDrag = (event: DragEvent) => {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData(
            DRAG_TYPE,
            JSON.stringify({ table: tableId, column: columnId })
        );
    };
    const allowDrop = (event: DragEvent) => {
        if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
    };
    // The drop goes before the header when it lands on the first half, and after it on the second.
    const dropColumn = (event: DragEvent<HTMLElement>) => {
        const data = readDrag(event.dataTransfer.getData(DRAG_TYPE));
        if (data?.table !== tableId) return;
        event.preventDefault();
        const rect = event.currentTarget.getBoundingClientRect();
        const isFirstHalf = event.clientX < rect.left + rect.width / 2;
        onPlace(data.column, isFirstHalf ? 'before' : 'after');
    };

    const startResize = (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
            pointerId: event.pointerId,
            x: event.clientX,
            from: width,
        };
    };
    const moveResize = (event: PointerEvent) => {
        const active = drag.current;
        if (active?.pointerId !== event.pointerId) return;
        onResize(Math.max(minWidth, active.from + event.clientX - active.x));
    };
    const endResize = () => {
        drag.current = null;
    };
    const resizeWithKey = (event: KeyboardEvent) => {
        const step = event.shiftKey ? LARGE_KEY_STEP : KEY_STEP;
        const sizes: Record<string, number> = {
            ArrowLeft: width - step,
            ArrowRight: width + step,
            Home: minWidth,
        };
        const next = sizes[event.key];
        if (next === undefined) return;
        event.preventDefault();
        onResize(Math.max(minWidth, next));
    };

    const label = (
        <Text inline id={labelId} data-part="label">
            {header}
        </Text>
    );

    return (
        <th
            scope="col"
            // The header holds buttons, so it takes its name from its label and not from all its content.
            aria-labelledby={labelId}
            className={className}
            style={style}
            aria-sort={sort}
            data-align={align}
            data-pinned={pinned}
            data-edge={edge || undefined}
            onDragOver={allowDrop}
            onDrop={dropColumn}
        >
            <div data-part="header" draggable onDragStart={startDrag}>
                {sortable ? (
                    <button
                        type="button"
                        data-part="sort"
                        aria-description="Sortable"
                        onClick={onSort}
                    >
                        {label}
                        <ArrowUp aria-hidden data-part="sort-icon" />
                    </button>
                ) : (
                    label
                )}
                {menu !== null && (
                    <Menu
                        align="end"
                        trigger={
                            <Button
                                variant="tertiary"
                                size={buttonSize}
                                icon={<ChevronDown />}
                                aria-label={`${header} options`}
                                data-part="menu"
                            />
                        }
                    >
                        {menu}
                    </Menu>
                )}
            </div>
            {resizable && (
                <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`Resize ${header}`}
                    aria-valuenow={Math.round(width)}
                    aria-valuemin={minWidth}
                    tabIndex={0}
                    data-part="resize"
                    onPointerDown={startResize}
                    onPointerMove={moveResize}
                    onPointerUp={endResize}
                    onPointerCancel={endResize}
                    onKeyDown={resizeWithKey}
                />
            )}
        </th>
    );
}

function readDrag(data: string): { table: string; column: string } | null {
    try {
        const parsed: unknown = JSON.parse(data);
        if (typeof parsed !== 'object' || parsed === null) return null;
        const { table, column } = parsed as Record<string, unknown>;
        if (typeof table !== 'string' || typeof column !== 'string') {
            return null;
        }
        return { table, column };
    } catch {
        return null;
    }
}
