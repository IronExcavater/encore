import {
    useRef,
    useState,
    type CSSProperties,
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { useDraggable } from '@dnd-kit/react';

import { ArrowUp, ChevronDown, Funnel, Pin } from '@encore/icons';

import Button from '../Button/Button';
import Menu from '../Menu/Menu';
import MenuGroup from '../MenuGroup/MenuGroup';
import MenuRow from '../MenuRow/MenuRow';
import Separator from '../Separator/Separator';
import Text from '../Text/Text';
import TextField from '../TextField/TextField';
import type { SortDirection } from './view';

// The empty value chooses every row, so a person can turn an options filter off.
const ALL = '';

/** The filter of a column: a text field in the header, or a menu of the column's values. */
export type TableHeaderFilter = {
    kind: 'text' | 'options';
    value: string;
    /** The values that an options filter offers. */
    options: readonly string[];
    onValueChange: (value: string) => void;
};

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
    /** Whether a pinned column stays in place. A pin wider than half the table scrolls with the others. */
    stuck?: boolean | undefined;
    edge?: boolean | undefined;
    filter?: TableHeaderFilter | undefined;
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
    stuck = true,
    edge = false,
    filter,
    onSort,
    onResize,
    onFit,
}: TableHeaderCellProps) {
    const { ref } = useDraggable({ id: columnId, type: 'column' });
    const [isEditing, setEditing] = useState(false);
    // Only the Filter row sends focus to the field, so any other close of the menu keeps its own focus.
    const [opensField, setOpensField] = useState(false);
    const fieldRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(
        null
    );
    const filterRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLButtonElement>(null);
    const filterLabel = `Filter ${header}`;
    const filterValue = filter?.value ?? '';
    const isFiltered = filterValue !== '';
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

    const openField = () => {
        flushSync(() => setEditing(true));
        fieldRef.current?.focus();
    };
    const closeField = () => {
        flushSync(() => setEditing(false));
        // The column menu holds the filter, so focus goes back to the button that opens it.
        (menuRef.current ?? filterRef.current)?.focus();
    };

    // An active filter shows its value in place of the name, which the header keeps as its accessible name.
    const label = (
        <Text inline data-part="label">
            {isFiltered ? filterValue : header}
            {pinned && <Pin aria-hidden data-part="pin-icon" />}
            {/* With no filter button, the icon shows that the value in the label filters. */}
            {isFiltered && menu !== null && (
                <Funnel
                    aria-hidden
                    fill="currentColor"
                    data-part="filter-icon"
                />
            )}
        </Text>
    );
    const description = [
        pinned && 'Pinned',
        isFiltered && `Filtered by ${filterValue}`,
    ]
        .filter(Boolean)
        .join(', ');
    const renderFilterButton = (onClick?: () => void) => (
        <Button
            ref={filterRef}
            variant="tertiary"
            size={buttonSize}
            icon={<Funnel fill={isFiltered ? 'currentColor' : 'none'} />}
            aria-label={filterLabel}
            data-part="filter"
            data-active={isFiltered || undefined}
            onClick={onClick}
        />
    );
    const filterOptions = filter?.kind === 'options' && (
        <MenuGroup
            label={filterLabel}
            value={filterValue}
            onValueChange={filter.onValueChange}
        >
            <MenuRow value={ALL} closeOnClick>
                All
            </MenuRow>
            {filter.options.map((option) => (
                <MenuRow key={option} value={option} closeOnClick>
                    {option}
                </MenuRow>
            ))}
        </MenuGroup>
    );
    // A header is narrow, so with a column menu the filter is a row of it, and the header keeps one button.
    const filterRow =
        filter &&
        (filterOptions ? (
            <MenuRow icon={<Funnel />} content={filterOptions}>
                Filter
            </MenuRow>
        ) : (
            // The menu is modal, so the field takes focus as the menu goes, through its final focus.
            <MenuRow
                icon={<Funnel />}
                onClick={() => {
                    setOpensField(true);
                    setEditing(true);
                }}
            >
                Filter
            </MenuRow>
        ));
    const menuRows = menu !== null && (
        <>
            {filterRow && (
                <>
                    {filterRow}
                    <Separator />
                </>
            )}
            {menu}
        </>
    );
    // Without the field, a menu gives focus back to its trigger.
    const menuFocus = {
        ...(opensField && { finalFocus: fieldRef }),
        onOpenChange: (open: boolean) => {
            if (open) setOpensField(false);
        },
    };
    const filterControl =
        menu === null &&
        (filterOptions ? (
            <Menu trigger={renderFilterButton()}>{filterOptions}</Menu>
        ) : (
            filter && renderFilterButton(openField)
        ));
    const title = sortable ? (
        <button
            type="button"
            data-part="sort"
            // The name holds the value that shows, so a person who speaks the visible text reaches the button.
            aria-label={isFiltered ? `${header}: ${filterValue}` : undefined}
            aria-description="Sortable"
            onClick={onSort}
        >
            {label}
            <ArrowUp aria-hidden data-part="sort-icon" />
        </button>
    ) : (
        label
    );

    const cell = (
        <th
            ref={ref}
            scope="col"
            // The header holds buttons and a filter value, so it takes its name from the column.
            aria-label={header}
            className={className}
            style={style}
            aria-sort={sort}
            aria-description={description || undefined}
            data-align={align}
            data-pinned={stuck ? pinned : undefined}
            data-edge={edge || undefined}
        >
            <div data-part="header">
                {isEditing ? (
                    // An empty field stays open while it has focus, so a person can type a new value.
                    <TextField
                        ref={fieldRef}
                        size="small"
                        aria-label={filterLabel}
                        placeholder={header}
                        value={filterValue}
                        onChange={(event) =>
                            filter?.onValueChange(event.target.value)
                        }
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') closeField();
                        }}
                        // An empty field filters nothing, so it gives the label back when focus leaves.
                        onBlur={() => {
                            if (filterValue === '') setEditing(false);
                        }}
                        end={<TextField.Clear label={`Clear ${filterLabel}`} />}
                    />
                ) : (
                    <>
                        {title}
                        {filterControl}
                    </>
                )}
                {menu !== null && (
                    <Menu
                        {...menuFocus}
                        align="end"
                        trigger={
                            <Button
                                ref={menuRef}
                                variant="tertiary"
                                size={buttonSize}
                                icon={<ChevronDown />}
                                aria-label={`${header} options`}
                                // The field takes the whole header, and the menu stays mounted to give the field focus.
                                hidden={isEditing}
                                data-part="menu"
                            />
                        }
                    >
                        {menuRows}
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
    if (menu === null) return cell;
    // A right click on the header opens the rows of its menu button, as it does in a spreadsheet.
    return (
        <Menu {...menuFocus} openOn="contextmenu" trigger={cell}>
            {menuRows}
        </Menu>
    );
}
