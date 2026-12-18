import {
    useCallback,
    useEffect,
    useEffectEvent,
    useId,
    useMemo,
    useRef,
    useState,
    type ComponentProps,
    type ReactNode,
} from 'react';
import clsx from 'clsx';

import FieldRules from './FieldRules';
import { FieldContext, type FieldControl, type FieldStatus } from './useField';
import {
    findFailedCheck,
    showsError,
    skipsChecks,
    type FieldMessages,
} from './validity';

/** A rule that a value must keep, with the sentence that tells a person what to do. */
export type FieldRule = {
    /** What to do, in one sentence, like `Use 10 or more characters.` */
    text: string;
    /** Whether the value keeps the rule. `values` holds the whole form, for a rule like "the same password again". */
    test: (value: string, values: FormData | null) => boolean;
};

export type FieldProps = ComponentProps<'div'> & {
    /** More about the field, like what it is for. The control shows it in its label's line. */
    description?: ReactNode;
    /** Rules of your own, on top of the browser's checks. The first rule that fails is the error of the field. */
    rules?: readonly FieldRule[];
    /** Our own text for each check of the browser, like `{ typeMismatch: 'Type the email that you sign in with.' }`. */
    messages?: FieldMessages;
};

const NO_RULES: readonly FieldRule[] = [];
const NO_MESSAGES: FieldMessages = {};
const CLEAN: FieldStatus = {
    invalid: false,
    failedCheck: false,
    message: '',
    results: [],
};

/**
 * Checks the control inside it with the browser's own validation, and adds rules and messages of its own. Put a
 * Field.Rules in it to show the rules and errors. It is not Base UI's Field, because that has its own timing for
 * errors and can't wait for a submit at the first value of a field.
 */
function Field({
    description,
    rules = NO_RULES,
    messages = NO_MESSAGES,
    className,
    children,
    ...props
}: FieldProps) {
    const id = useId();
    const [control, setControl] = useState<FieldControl | null>(null);
    const [status, setStatus] = useState<FieldStatus>(CLEAN);
    const [rulesCount, setRulesCount] = useState(0);
    const [checkCount, setCheckCount] = useState(0);
    const [alone, setAlone] = useState(false);
    // The first value, the last change and the last submit decide when an error shows, and they never render on their own.
    const progress = useRef({ initial: '', done: false, asked: false });

    const check = useEffectEvent(() => {
        if (!control) return;
        const values = control.form ? new FormData(control.form) : null;
        const results = rules.map((rule) => ({
            text: rule.text,
            met: rule.test(control.value, values),
        }));
        const failedRule = results.find((result) => !result.met);
        control.setCustomValidity(failedRule?.text ?? '');

        // A failed rule speaks first, so the browser's message shows only when every rule passes.
        const key = failedRule ? undefined : findFailedCheck(control.validity);
        const invalid = showsError({
            failing: !control.validity.valid,
            done: progress.current.done,
            atDefault: control.value === progress.current.initial,
            asked: progress.current.asked,
        });
        setStatus((previous) => {
            const next = {
                invalid,
                failedCheck: key !== undefined,
                // The browser's message names the problem, like a missing @, and it speaks the person's language.
                message: key
                    ? (messages[key] ?? control.validationMessage)
                    : previous.message,
                results,
            };
            return isSameStatus(previous, next) ? previous : next;
        });
    });

    // The browser shows the message of an invalid control as a tooltip unless its form has noValidate.
    useEffect(() => {
        if (!control || control.form || control.hasAttribute('form')) return;
        setAlone(true);
    }, [control]);

    // This effect comes before the next, so the next one finds the form of a field with no form around it.
    useEffect(() => {
        if (!control || !alone) return;
        control.setAttribute('form', `${id}-form`);
        return () => control.removeAttribute('form');
    }, [control, alone, id]);

    useEffect(() => {
        if (!control) return;
        const form = control.form;
        progress.current = {
            initial: control.value,
            done: false,
            asked: false,
        };
        let timer = 0;

        // A new value ends the wait that a submit started.
        const edit = () => {
            progress.current.asked = false;
            check();
        };
        // The change event comes as the person leaves an edited field, the same moment as :user-invalid.
        const commit = () => {
            progress.current.done = true;
            edit();
        };
        // Another field can change a rule of this one, like the password for its confirm field.
        const editOther = (event: Event) => {
            if (event.target !== control) check();
        };
        // A button with formNoValidate sends the form with no checks, so its submit shows no errors.
        const submit = (event: SubmitEvent) => {
            if (skipsChecks(event.submitter)) return;
            progress.current.done = true;
            progress.current.asked = true;
            check();
        };
        // A reset puts the first values back after the event, so the check waits for them.
        const reset = () => {
            progress.current.done = false;
            progress.current.asked = false;
            clearTimeout(timer);
            timer = window.setTimeout(check);
        };

        control.addEventListener('input', edit);
        control.addEventListener('change', commit);
        form?.addEventListener('input', editOther);
        form?.addEventListener('submit', submit);
        form?.addEventListener('reset', reset);
        check();
        return () => {
            clearTimeout(timer);
            control.removeEventListener('input', edit);
            control.removeEventListener('change', commit);
            form?.removeEventListener('input', editOther);
            form?.removeEventListener('submit', submit);
            form?.removeEventListener('reset', reset);
        };
    }, [control, alone]);

    // New rules, new messages or a request from the control can change the result, so the field checks again.
    useEffect(() => check(), [rules, messages, checkCount]);

    const recheck = useCallback(() => setCheckCount((count) => count + 1), []);

    const registerRules = useCallback(() => {
        setRulesCount((count) => count + 1);
        return () => setRulesCount((count) => count - 1);
    }, []);

    const failedRule = status.results.find((result) => !result.met);
    const error = status.failedCheck
        ? status.message
        : (failedRule?.text ?? null);
    const value = useMemo(
        () => ({
            ...status,
            controlId: `${id}-control`,
            descriptionId: `${id}-description`,
            rulesId: `${id}-rules`,
            errorId: `${id}-error`,
            description,
            hasRules: rulesCount > 0,
            error,
            registerControl: setControl,
            registerRules,
            recheck,
        }),
        [status, id, description, rulesCount, error, registerRules, recheck]
    );

    return (
        <FieldContext value={value}>
            <div
                {...props}
                className={clsx('field', className)}
                data-invalid={status.invalid || undefined}
                data-rules={rules.length > 0 || undefined}
            >
                {children}
                {alone && (
                    <form
                        id={`${id}-form`}
                        noValidate
                        hidden
                        // Enter in a lone text field submits this form, which only checks the field.
                        onSubmit={(event) => event.preventDefault()}
                    />
                )}
            </div>
        </FieldContext>
    );
}

Field.Rules = FieldRules;

export default Field;

function isSameStatus(a: FieldStatus, b: FieldStatus): boolean {
    const sameResults =
        a.results.length === b.results.length &&
        a.results.every(
            (result, index) =>
                result.text === b.results[index]?.text &&
                result.met === b.results[index]?.met
        );
    return (
        a.invalid === b.invalid &&
        a.failedCheck === b.failedCheck &&
        a.message === b.message &&
        sameResults
    );
}
