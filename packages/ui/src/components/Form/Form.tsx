import {
    useCallback,
    useMemo,
    useRef,
    type ComponentProps,
    type ReactNode,
    type SubmitEvent,
} from 'react';
import clsx from 'clsx';

import { composeRefs } from '../../helpers/ref';
import { skipsChecks } from '../Field/validity';
import Notice from '../Notice/Notice';

export type FormProps = ComponentProps<'form'> & {
    /** An error of the whole form, like a sign-in that failed. It floats under the button that sent the form. */
    error?: ReactNode;
    /** More about the error, like the message of the service that failed. */
    errorDetail?: ReactNode;
};

/**
 * A form that checks its fields with the browser's validation but shows the errors in our own style. The browser
 * draws no bubble and no tooltip. A submit with an invalid field focuses that field and doesn't call `onSubmit`, as a
 * form without `noValidate` would. A submit button with `formNoValidate` sends the form with no checks. An error of the
 * whole form floats under the button that sent it and moves nothing, so every form shows a failure the same way.
 */
export default function Form({
    error,
    errorDetail,
    className,
    onSubmit,
    ref,
    children,
    ...props
}: FormProps) {
    const hasError = error !== undefined && error !== null && error !== false;
    const formRef = useRef<HTMLFormElement>(null);
    const submitterRef = useRef<HTMLElement | null>(null);
    const formRefs = useMemo(() => composeRefs(formRef, ref), [ref]);
    // An error with no submit yet, like one from an earlier visit, floats under the form.
    const findAnchor = useCallback(
        () => submitterRef.current ?? formRef.current,
        []
    );

    const submit = (event: SubmitEvent<HTMLFormElement>) => {
        submitterRef.current = event.submitter;
        const invalid = skipsChecks(event.submitter)
            ? undefined
            : findInvalid(event.currentTarget);
        if (!invalid) {
            onSubmit?.(event);
            return;
        }
        event.preventDefault();
        invalid.focus();
    };

    return (
        <form
            {...props}
            ref={formRefs}
            // The form checks itself on submit, so the browser shows no bubble and no tooltip of its own.
            noValidate
            className={clsx('form', className)}
            onSubmit={submit}
        >
            {children}
            {hasError && (
                <Notice
                    tone="negative"
                    anchor={findAnchor}
                    detail={errorDetail}
                >
                    {error}
                </Notice>
            )}
        </form>
    );
}

function findInvalid(form: HTMLFormElement): HTMLElement | undefined {
    for (const element of form.elements) {
        const isControl =
            element instanceof HTMLInputElement ||
            element instanceof HTMLTextAreaElement ||
            element instanceof HTMLSelectElement;
        if (isControl && element.willValidate && !element.checkValidity())
            return element;
    }
    return undefined;
}
