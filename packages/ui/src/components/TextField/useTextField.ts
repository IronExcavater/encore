import { createContext, useContext } from 'react';

import type { FieldControl } from '../Field/useField';

/** What the parts of a TextField, like TextField.Clear, read from the field that they sit in. */
export type TextFieldContextValue = {
    control: FieldControl | null;
    /** The value now, for a controlled or an uncontrolled field. */
    value: string;
    maxLength: number | undefined;
    /** Whether the person can change the value, so a part like TextField.Clear can hide. */
    editable: boolean;
    revealed: boolean;
    setRevealed: (revealed: boolean) => void;
};

export const TextFieldContext = createContext<TextFieldContextValue | null>(
    null
);

/** The TextField around a part. It throws when the part has no TextField around it, and names the part. */
export default function useTextField(part: string): TextFieldContextValue {
    const textField = useContext(TextFieldContext);
    if (!textField)
        throw new Error(`${part} needs a TextField around it, in a slot.`);
    return textField;
}
