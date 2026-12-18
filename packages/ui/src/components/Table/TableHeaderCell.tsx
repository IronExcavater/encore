import {
    useId,
    useRef,
    type CSSProperties,
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
} from 'react';
import { useDraggable } from '@dnd-kit/react';

import { ArrowUp, ChevronDown, Pin } from '@encore/icons';

import Button from '../Button/Button';
import Menu from '../Menu/Menu';
import Text from '../Text/Text';
import type { SortDirection } from './view';

const KEY_STEP = 8;
const LARGE_KEY_STEP = KEY_STEP * 5;

export type TableHeaderCellProps = {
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
    /** Gives the column the width of its content, from a double click on the resize handle. */
    onFit: () => void;
};

/** A column header of a Table: the sort button, the column menu, the resize handle and the place where a drag starts. */
export default function TableHeaderCell({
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
    onFit,
}: TableHeaderCellProps) {
    const labelId = useId();
    const { ref } = useDraggable({ id: columnId, type: 'column' });
    const drag = useRef<{ pointerId: number; x: number; from: number } | null>(
        null
    );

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
            {pinned && <Pin aria-hidden data-part="pin-icon" />}
        </Text>
    );

    return (
        <th
            ref={ref}
            scope="col"
            // The header holds buttons, so it takes its name from its label and not from all its content.
            aria-labelledby={labelId}
            className={className}
            style={style}
            aria-sort={sort}
            aria-description={pinned && 'Pinned'}
            data-align={align}
            data-pinned={pinned}
            data-edge={edge || undefined}
        >
            <div data-part="header">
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
                    onDoubleClick={onFit}
                />
            )}
        </th>
    );
}
