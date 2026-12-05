import type { MouseEvent } from 'react';

import { X } from '@encore/icons';

import Button from '../Button/Button';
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
    const { clear, value, editable } = useTextField('TextField.Clear');
    if (!clear || value === '' || !editable) return null;

    return (
        <Tooltip>
            <Button
                variant="tertiary"
                size="small"
                icon={<X />}
                aria-label={label}
                onMouseDown={keepFocus}
                onClick={clear}
            />
        </Tooltip>
    );
}

// A press keeps the focus in the field, so the caret stays where it was.
function keepFocus(event: MouseEvent) {
    event.preventDefault();
}
