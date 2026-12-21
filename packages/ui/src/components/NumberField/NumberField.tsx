import { useId, type CSSProperties } from 'react';
import { NumberField as BaseNumberField } from '@base-ui/react/number-field';
import clsx from 'clsx';

import { ChevronDown, ChevronUp } from '@encore/icons';

import type { LabelProps } from '../../helpers/label';
import Text from '../Text/Text';

export type NumberFieldProps = Omit<
    BaseNumberField.Root.Props,
    'className' | 'style' | 'children' | 'render'
> &
    LabelProps & {
        // The name goes to the input, not to the root around it.
        'aria-label'?: string | undefined;
        /** The size of the box and its text, the same scale as TextField. */
        size?: 'small' | 'medium' | 'large';
        placeholder?: string | undefined;
        className?: string | undefined;
        style?: CSSProperties | undefined;
    };

/**
 * A field for a number, with the look of TextField and an up and a down button at its end, on Base UI's
 * `NumberField`. The arrow keys step the value, and Home and End go to its limits.
 */
export default function NumberField({
    label,
    size = 'medium',
    placeholder,
    'aria-label': ariaLabel,
    id,
    className,
    ...props
}: NumberFieldProps) {
    const fallbackId = useId();
    const inputId = id ?? fallbackId;

    return (
        <BaseNumberField.Root
            {...props}
            id={inputId}
            className={clsx('text-field number-field', className)}
            data-size={size}
            data-variant="boxed"
            data-label={label === undefined ? undefined : 'above'}
        >
            {label !== undefined && (
                <label htmlFor={inputId} data-part="label">
                    <Text inline>{label}</Text>
                </label>
            )}
            <BaseNumberField.Group data-part="box">
                <span data-part="value">
                    <BaseNumberField.Input
                        data-part="control"
                        aria-label={ariaLabel}
                        placeholder={placeholder}
                    />
                </span>
                <span data-part="steppers">
                    <BaseNumberField.Increment data-part="stepper">
                        <ChevronUp aria-hidden />
                    </BaseNumberField.Increment>
                    <BaseNumberField.Decrement data-part="stepper">
                        <ChevronDown aria-hidden />
                    </BaseNumberField.Decrement>
                </span>
            </BaseNumberField.Group>
        </BaseNumberField.Root>
    );
}
