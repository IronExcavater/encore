import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor } from 'storybook/test';

import Button from '@return-spotify-lyrics/ui/Button';
import Field from '@return-spotify-lyrics/ui/Field';
import Form from '@return-spotify-lyrics/ui/Form';
import TextField from '@return-spotify-lyrics/ui/TextField';

const meta = {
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
} satisfies Meta<typeof Form>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A submit with a missing value shows every error, focuses the first field and doesn't send. A correct form sends. */
export const CreateAccount: Story = {
    play: async ({ canvas, userEvent, args, step }) => {
        const email = canvas.getByRole('textbox', { name: 'Email' });
        const submit = canvas.getByRole('button', { name: 'Create account' });

        await step(
            'A submit with empty fields shows the errors and focuses the first one',
            async () => {
                await userEvent.click(submit);
                await waitFor(() =>
                    expect(
                        canvas.getAllByText('Fill in this field.')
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
};

/** A field at its first value shows no error until a submit, so a value that the app filled in doesn't look wrong. */
export const FirstValue: Story = {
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
        const email = canvas.getByRole('textbox', { name: 'Email' });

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
};

/** Save draft skips the checks with `formNoValidate`, and Undo changes resets every field and its count. */
export const SaveDraft: Story = {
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
};
