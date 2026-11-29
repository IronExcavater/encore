import type { MouseEvent } from 'react';

import { Eye, EyeOff } from '@return-spotify-lyrics/icons';

import Button from '../Button/Button';
import Tooltip from '../Tooltip/Tooltip';
import useTextField from './useTextField';

export type TextFieldRevealProps = {
    /** The name of the button, which its tooltip shows too. It stays the same, and `aria-pressed` gives the state. */
    label?: string;
};

/** A button for the slot of a password TextField that shows or hides the password. */
export default function TextFieldReveal({
    label = 'Show password',
}: TextFieldRevealProps) {
    const { revealed, setRevealed } = useTextField('TextField.Reveal');

    return (
        <Tooltip>
            <Button
                variant="tertiary"
                size="small"
                icon={revealed ? <EyeOff /> : <Eye />}
                aria-label={label}
                aria-pressed={revealed}
                onMouseDown={keepFocus}
                onClick={() => setRevealed(!revealed)}
            />
        </Tooltip>
    );
}

// A press keeps the focus in the field, so the caret stays where it was.
function keepFocus(event: MouseEvent) {
    event.preventDefault();
}
