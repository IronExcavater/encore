import { createContext, useContext, type ReactNode } from 'react';

import type { RuleResult } from './validity';

/** The element that a Field checks. */
export type FieldControl = HTMLInputElement | HTMLTextAreaElement;

/** What a Field found the last time that it checked its control. */
export type FieldStatus = {
    /** Whether the field shows its error now. */
    invalid: boolean;
    /** Whether a check of the browser fails, while every rule passes. */
    failedCheck: boolean;
    /** The message of the last failed check. It stays after the check passes, so a closing row keeps its text. */
    message: string;
    results: readonly RuleResult[];
};

export type FieldContextValue = FieldStatus & {
    controlId: string;
    descriptionId: string;
    rulesId: string;
    errorId: string;
    description: ReactNode;
    /** Whether a Field.Rules shows the errors. Without one, the control shows its error in a tooltip. */
    hasRules: boolean;
    /** The first error to show: the browser's message or the first failed rule. */
    error: string | null;
    registerControl: (control: FieldControl | null) => void;
    registerRules: () => () => void;
    /** Checks the control again after a change that fires no event, like a value or a limit from the app. */
    recheck: () => void;
};

export const FieldContext = createContext<FieldContextValue | null>(null);

/** The Field around a control, or `null` when it has none. */
export default function useField(): FieldContextValue | null {
    return useContext(FieldContext);
}
