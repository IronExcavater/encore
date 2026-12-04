import type { ComponentProps } from 'react';

import OptionBox from '../OptionBox/OptionBox';
import TextField from '../TextField/TextField';

// The empty value chooses every row, so a person can turn an options filter off.
const ALL = '';

export type TableFilterProps = Omit<ComponentProps<'td'>, 'children'> & {
    header: string;
    kind: 'text' | 'options' | undefined;
    /** The values that an options filter offers. */
    options: readonly string[];
    value: string;
    onValueChange: (value: string) => void;
};

/** The filter cell of a column in the filter row of a Table: a text field or a box of the column's values. */
export default function TableFilter({
    header,
    kind,
    options,
    value,
    onValueChange,
    ...props
}: TableFilterProps) {
    const label = `Filter ${header}`;
    const control =
        kind === 'options' ? (
            <OptionBox
                size="small"
                aria-label={label}
                options={[
                    { value: ALL, label: 'All' },
                    ...options.map((option) => ({
                        value: option,
                        label: option,
                    })),
                ]}
                value={value}
                onValueChange={onValueChange}
            />
        ) : (
            <TextField
                size="small"
                aria-label={label}
                placeholder="Filter"
                value={value}
                onChange={(event) => onValueChange(event.target.value)}
                end={<TextField.Clear label={`Clear ${label}`} />}
            />
        );
    return <td {...props}>{kind !== undefined && control}</td>;
}
