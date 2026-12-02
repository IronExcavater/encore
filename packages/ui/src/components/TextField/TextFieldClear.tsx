import type { MouseEvent } from 'react';

import { X } from '@encore/icons';

import Button from '../Button/Button';
import type { FieldControl } from '../Field/useField';
import Tooltip from '../Tooltip/Tooltip';
import useTextField from './useTextField';

export type TextFieldClearProps = {
    /** The name of the button, which its tooltip shows too. */
    label?: string;
};

/** A button for a TextField slot that empties the value and keeps the focus. It shows only while there is a value. */
export default function TextFieldClear({
    label = 'Clear',
}: TextFieldClearProps) {
    const { control, value, editable } = useTextField('TextField.Clear');
    if (!control || value === '' || !editable) return null;

    const clear = () => {
        setValueAsTyped(control, '');
        control.focus();
    };

    return (
        <Tooltip
            trigger={
                <Button
                    variant="tertiary"
                    size="small"
                    icon={<X />}
                    aria-label={label}
                    onMouseDown={keepFocus}
                    onClick={clear}
                />
            }
        />
    );
}

// A press keeps the focus in the field, so the caret stays where it was.
function keepFocus(event: MouseEvent) {
    event.preventDefault();
}

// The native setter skips React's own copy of the value, so the input event reaches onChange as typing does.
function setValueAsTyped(control: FieldControl, value: string) {
    const prototype =
        control instanceof HTMLTextAreaElement
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(
        control,
        value
    );
    control.dispatchEvent(new Event('input', { bubbles: true }));
}
