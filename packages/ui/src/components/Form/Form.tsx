import type { ComponentProps, ReactNode, SubmitEvent } from 'react';
import clsx from 'clsx';

import { skipsChecks } from '../Field/validity';
import Notice from '../Notice/Notice';

export type FormProps = ComponentProps<'form'> & {
    /** An error of the whole form, like a sign-in that failed. It shows as a Notice that floats under the form. */
    error?: ReactNode;
    /** More about the error, like the message of the service that failed. */
    errorDetail?: ReactNode;
};

/**
 * A form that checks its fields with the browser's validation but shows the errors in our own style. The browser
 * draws no bubble and no tooltip. A submit with an invalid field focuses that field and doesn't call `onSubmit`, as a
 * form without `noValidate` would. A submit button with `formNoValidate` sends the form with no checks. An error of the
 * whole form floats under it and moves nothing, so every form shows a failure the same way.
 */
export default function Form({
    error,
    errorDetail,
    className,
    onSubmit,
    children,
    ...props
}: FormProps) {
    const hasError = error !== undefined && error !== null && error !== false;

    const submit = (event: SubmitEvent<HTMLFormElement>) => {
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
            // The form checks itself on submit, so the browser shows no bubble and no tooltip of its own.
            noValidate
            className={clsx('form', className)}
            onSubmit={submit}
        >
            {children}
            {hasError && (
                <Notice tone="negative" layout="callout" detail={errorDetail}>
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
