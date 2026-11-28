import type { ComponentProps, SubmitEvent } from 'react';
import clsx from 'clsx';

export type FormProps = ComponentProps<'form'>;

/**
 * A form that checks its fields with the browser's validation but shows the errors in our own style. The browser
 * draws no bubble and no tooltip. A submit with an invalid field focuses that field and doesn't call `onSubmit`, as a
 * form without `noValidate` would.
 */
export default function Form({ className, onSubmit, ...props }: FormProps) {
    const submit = (event: SubmitEvent<HTMLFormElement>) => {
        const invalid = findInvalid(event.currentTarget);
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
        />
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
