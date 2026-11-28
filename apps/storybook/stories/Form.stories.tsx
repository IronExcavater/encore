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
