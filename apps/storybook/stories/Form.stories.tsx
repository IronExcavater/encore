import { expect, fn, waitFor, within } from 'storybook/test';

import Button from '@encore/ui/Button';
import Field from '@encore/ui/Field';
import Form from '@encore/ui/Form';
import TextField from '@encore/ui/TextField';

import preview from '../.storybook/preview';

const meta = preview.meta({
    title: 'Form',
    component: Form,
    args: {
        onSubmit: fn(),
    },
    render: ({ onSubmit, ...args }) => (
        <Form
            {...args}
            className="grid w-80 gap-5"
            // The story stays on the page, so the submit goes no further than the handler.
            onSubmit={(event) => {
                event.preventDefault();
                onSubmit?.(event);
            }}
        >
            <Field>
                <TextField
                    label="Email"
                    type="email"
                    autoComplete="email"
                    required
                />
                <Field.Rules />
            </Field>
            <Field>
                <TextField
                    label="Display name"
                    autoComplete="nickname"
                    required
                />
                <Field.Rules />
            </Field>
            <Button type="submit" variant="primary" tone="accent">
                Create account
            </Button>
        </Form>
    ),
});

/** A submit with a missing value shows every error, focuses the first field and doesn't send. A correct form sends. */
export const CreateAccount = meta.story({
    play: async ({ canvas, userEvent, args, step }) => {
        const email = canvas.getByRole<HTMLInputElement>('textbox', {
            name: 'Email',
        });
        const submit = canvas.getByRole('button', { name: 'Create account' });

        await step(
            'A submit with empty fields shows the errors and focuses the first one',
            async () => {
                await userEvent.click(submit);
                await waitFor(() =>
                    expect(
                        canvas.getAllByText(email.validationMessage)
                    ).toHaveLength(2)
                );
                await expect(email).toHaveFocus();
                await expect(args.onSubmit).not.toHaveBeenCalled();
            }
        );

        await step('A correct form sends', async () => {
            await userEvent.type(email, 'sam@example.com');
            await userEvent.type(
                canvas.getByRole('textbox', { name: 'Display name' }),
                'Sam'
            );
            await userEvent.click(submit);
            await expect(args.onSubmit).toHaveBeenCalledOnce();
        });
    },
});

/** A field with no Field.Rules shows its error in a tooltip, so a submit that fails focuses the field and moves nothing. */
export const ErrorInTooltip = meta.story({
    render: ({ onSubmit, ...args }) => (
        <Form
            {...args}
            className="grid w-80 gap-5"
            onSubmit={(event) => {
                event.preventDefault();
                onSubmit?.(event);
            }}
        >
            <Field>
                <TextField
                    label="Email"
                    type="email"
                    autoComplete="email"
                    required
                />
            </Field>
            <Button type="submit" variant="primary" tone="accent">
                Send sign-in link
            </Button>
        </Form>
    ),
    play: async ({ canvas, canvasElement, userEvent, args }) => {
        const email = canvas.getByRole<HTMLInputElement>('textbox', {
            name: 'Email',
        });
        const submit = canvas.getByRole('button', {
            name: 'Send sign-in link',
        });
        // The canvas centres the scene and a font can load late, so the test measures from the field, not the page.
        const measureGap = () =>
            submit.getBoundingClientRect().top -
            email.getBoundingClientRect().bottom;
        const gap = measureGap();

        await userEvent.click(submit);
        await expect(email).toHaveFocus();
        await expect(email).toHaveAccessibleDescription(
            email.validationMessage
        );
        await expect(args.onSubmit).not.toHaveBeenCalled();
        // The tooltip is in a portal, next to a hidden copy of the error for screen readers.
        const page = within(canvasElement.ownerDocument.body);
        await waitFor(() =>
            expect(
                page
                    .getAllByText(email.validationMessage)
                    .filter((node) => node.checkVisibility())
            ).toHaveLength(1)
        );
        await expect(Math.abs(measureGap() - gap)).toBeLessThanOrEqual(1);
    },
});

/** A field at its first value shows no error until a submit, so a value that the app filled in doesn't look wrong. */
export const FirstValue = meta.story({
    render: ({ onSubmit, ...args }) => (
        <Form
            {...args}
            className="grid w-80 gap-5"
            onSubmit={(event) => {
                event.preventDefault();
                onSubmit?.(event);
            }}
        >
            <Field>
                <TextField
                    label="Email"
                    type="email"
                    defaultValue="sam@"
                    required
                />
                <Field.Rules />
            </Field>
            <Button type="submit" variant="primary" tone="accent">
                Save
            </Button>
        </Form>
    ),
    play: async ({ canvas, userEvent, step }) => {
        const email = canvas.getByRole<HTMLInputElement>('textbox', {
            name: 'Email',
        });

        await step('Focus in and out shows no error', async () => {
            await userEvent.click(email);
            await userEvent.tab();
            await expect(email).not.toHaveAttribute('aria-invalid');
        });

        await step('A submit shows the error', async () => {
            await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
            await waitFor(() =>
                expect(email).toHaveAttribute('aria-invalid', 'true')
            );
            await expect(email).toHaveFocus();
        });

        await step('A correct value takes the error away', async () => {
            await userEvent.type(email, 'example.com');
            await expect(email).not.toHaveAttribute('aria-invalid');
        });
    },
});

/** Save draft skips the checks with `formNoValidate`, and Undo changes resets every field and its count. */
export const SaveDraft = meta.story({
    render: ({ onSubmit, ...args }) => (
        <Form
            {...args}
            className="grid w-80 gap-5"
            onSubmit={(event) => {
                event.preventDefault();
                onSubmit?.(event);
            }}
        >
            <Field>
                <TextField label="Title" required />
                <Field.Rules />
            </Field>
            <TextField
                label="Caption"
                maxLength={40}
                defaultValue="Live at the harbour"
                end={<TextField.Count />}
            />
            <div className="flex flex-wrap gap-2">
                <Button type="reset" variant="tertiary">
                    Undo changes
                </Button>
                <Button type="submit" formNoValidate>
                    Save draft
                </Button>
                <Button type="submit" variant="primary" tone="accent">
                    Publish
                </Button>
            </div>
        </Form>
    ),
    play: async ({ canvas, userEvent, args, step }) => {
        const title = canvas.getByRole('textbox', { name: 'Title' });

        await step(
            'Save draft sends the form with an empty title and no error',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Save draft' })
                );
                await expect(args.onSubmit).toHaveBeenCalledOnce();
                await expect(title).not.toHaveAttribute('aria-invalid');
            }
        );

        await step('Publish checks the form first', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Publish' })
            );
            await waitFor(() =>
                expect(title).toHaveAttribute('aria-invalid', 'true')
            );
            await expect(args.onSubmit).toHaveBeenCalledOnce();
        });

        await step(
            'Undo changes puts back the first caption and its count',
            async () => {
                await userEvent.type(
                    canvas.getByRole('textbox', { name: 'Caption' }),
                    '!'
                );
                await expect(canvas.getByText('20/40')).toBeVisible();
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Undo changes' })
                );
                await waitFor(() =>
                    expect(canvas.getByText('19/40')).toBeVisible()
                );
            }
        );
    },
});
