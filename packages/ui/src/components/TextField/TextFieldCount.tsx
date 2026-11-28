import type { ComponentProps } from 'react';
import clsx from 'clsx';

import Text from '../Text/Text';
import useTextField from './useTextField';

export type TextFieldCountProps = Omit<ComponentProps<'span'>, 'children'>;

/** The number of characters, for a TextField slot. It counts out of the field's `maxLength` when it has one. */
export default function TextFieldCount({
    className,
    ...props
}: TextFieldCountProps) {
    const { value, maxLength } = useTextField('TextField.Count');
    // The browser counts maxLength in UTF-16 units, so the count does too.
    const count = value.length;
    const isFull = maxLength !== undefined && count >= maxLength;

    return (
        <Text
            inline
            {...props}
            className={clsx('text-field-count', className)}
            data-full={isFull || undefined}
        >
            {maxLength === undefined ? count : `${count}/${maxLength}`}
        </Text>
    );
}
