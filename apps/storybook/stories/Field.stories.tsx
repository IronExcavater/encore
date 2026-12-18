import { useState, type ComponentProps } from 'react';
import { expect, waitFor, within } from 'storybook/test';

import Button from '@encore/ui/Button';
import Field from '@encore/ui/Field';
import Form from '@encore/ui/Form';
import TextField from '@encore/ui/TextField';

import preview from '../.storybook/preview';

const meta = preview.meta({
    title: 'Field',
    component: Field,
    args: {
        description: 'You sign in with this address.',
    },
    argTypes: {
        description: { control: 'text' },
        children: { control: false },
    },
    render: (args) => (
        <Field {...args} className="w-80">
            <TextField
                label="Email"
                type="email"
                autoComplete="email"
                required
            />
            <Field.Rules />
        </Field>
    ),
});

/** The description reads on from the label. An error shows once the person leaves the field, and goes as they fix it. */
export const Email = meta.story({
    play: async ({ canvas, userEvent, args, step }) => {
        const email = canvas.getByRole<HTMLInputElement>('textbox', {
            name: 'Email',
        });

        await step(
            'The description is the description of the field, not part of its name',
            async () => {
                await expect(email).toHaveAccessibleDescription(
                    expect.stringContaining(String(args.description))
                );
            }
        );

        await step(
            'A field outside a Form stops the tooltip that the browser shows for an invalid control',
            async () => {
                // The browser's tooltip is not in the page, and it shows only when the form owner has no noValidate.
                await expect(email.form?.noValidate).toBe(true);
            }
        );

        await step('No error shows while the person types', async () => {
            await userEvent.type(email, 'sam@');
            await expect(email).not.toHaveAttribute('aria-invalid');
        });

        await step(
            'The error shows when focus leaves, in the words of the browser',
            async () => {
                await userEvent.tab();
                await waitFor(() =>
                    expect(email).toHaveAccessibleDescription(
                        expect.stringContaining(email.validationMessage)
                    )
                );
                await expect(email).toHaveAttribute('aria-invalid', 'true');
            }
        );

        await step('A correct value takes the error away', async () => {
            await userEvent.type(email, 'example.com');
            await waitFor(() =>
                expect(
                    canvas
                        .queryAllByRole('listitem')
                        .filter((row) => row.checkVisibility())
                ).toHaveLength(0)
            );
            await expect(email).not.toHaveAttribute('aria-invalid');
        });
    },
});

/** Every rule shows from the start and is ticked as it is met. The confirm field checks the password field. */
export const NewPassword = meta.story({
    args: {
        description: 'Use it only for this app.',
        rules: [
            {
                text: 'Use 10 or more characters.',
                test: (value: string) => value.length >= 10,
            },
            {
                text: 'Use a letter.',
                test: (value: string) => /\p{L}/u.test(value),
            },
            {
                text: 'Use a number or a special character.',
                test: (value: string) => /[^\p{L}]/u.test(value),
            },
        ],
    },
    render: (args) => (
        <Form className="grid w-80 gap-5">
            <Field {...args}>
                <TextField
                    label="Password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    end={<TextField.Reveal />}
                />
                <Field.Rules show="all" />
            </Field>
            <Field
                messages={{ valueMissing: 'Type your password again.' }}
                rules={[
                    {
                        // An empty field passes, so the message for a missing value speaks for it.
                        text: 'Type the same password again.',
                        test: (value, values) =>
                            value === '' || value === values?.get('password'),
                    },
                ]}
            >
                <TextField
                    label="Confirm password"
                    name="confirm"
                    type="password"
                    autoComplete="new-password"
                    required
                />
                <Field.Rules />
            </Field>
        </Form>
    ),
    play: async ({ canvas, userEvent, step }) => {
        // The label's text holds the description too, so the query matches the start of it.
        const password = canvas.getByLabelText(/^Password/);
        const confirm = canvas.getByLabelText('Confirm password');

        await step('Every rule shows as not done at first', async () => {
            await expect(canvas.getByText('Use a letter.')).toHaveTextContent(
                'Not done: Use a letter.'
            );
        });

        await step('Each rule is ticked as it is met', async () => {
            await userEvent.type(password, 'harbour');
            await expect(canvas.getByText('Use a letter.')).toHaveTextContent(
                'Done: Use a letter.'
            );
            await expect(
                canvas.getByText('Use 10 or more characters.')
            ).toHaveTextContent('Not done: Use 10 or more characters.');
        });

        await step(
            'A different password in the confirm field shows the rule',
            async () => {
                await userEvent.type(password, ' lights 2');
                await userEvent.type(confirm, 'harbour');
                await userEvent.tab();
                await waitFor(() =>
                    expect(
                        canvas.getByText('Type the same password again.')
                    ).toBeVisible()
                );
            }
        );
    },
});

/** Without a Field.Rules, the field shows its error in a tooltip, and a screen reader reads it as the description. */
export const ErrorInTooltip = meta.story({
    args: {
        description: undefined,
    },
    render: (args) => (
        <Field {...args} className="w-80">
            <TextField label="Email" type="email" autoComplete="email" />
        </Field>
    ),
    play: async ({ canvas, canvasElement, userEvent }) => {
        const email = canvas.getByRole<HTMLInputElement>('textbox', {
            name: 'Email',
        });
        await userEvent.type(email, 'sam@');
        const message = email.validationMessage;
        await userEvent.tab();
        await waitFor(() => expect(email).toHaveAccessibleDescription(message));

        // Focus opens the tooltip, as a pointer does. It renders in a portal, next to a hidden copy for screen readers.
        await userEvent.tab({ shift: true });
        await expect(email).toHaveFocus();
        const page = within(canvasElement.ownerDocument.body);
        await waitFor(() =>
            expect(
                page
                    .getAllByText(message)
                    .filter((node) => node.checkVisibility())
            ).toHaveLength(1)
        );

        // The error is red, as under a field, so a probe reads the theme's red to compare with.
        const shown = page
            .getAllByText(message)
            .find((node) => node.checkVisibility());
        const probe = canvasElement.ownerDocument.createElement('span');
        probe.style.color = 'var(--text-color-negative)';
        canvasElement.append(probe);
        const red = getComputedStyle(probe).color;
        probe.remove();
        await expect(shown && getComputedStyle(shown).color).toBe(red);
    },
});

// The app spots a typo and offers the fixed address, so the value changes with no input event.
function SuggestedEmail(props: ComponentProps<typeof Field>) {
    const [email, setEmail] = useState('');

    return (
        <div className="grid w-80 gap-3">
            <Field {...props}>
                <TextField
                    label="Email"
                    type="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.currentTarget.value)}
                />
                <Field.Rules />
            </Field>
            <Button onClick={() => setEmail('sam@example.com')}>
                Use sam@example.com
            </Button>
        </div>
    );
}

/** A value from the app, like a suggested address, fires no input event, and the Field still checks it. */
export const Suggestion = meta.story({
    render: (args) => <SuggestedEmail {...args} />,
    play: async ({ canvas, userEvent, step }) => {
        const email = canvas.getByRole('textbox', { name: /^Email/ });

        await step('A wrong address shows its error', async () => {
            await userEvent.type(email, 'sam@');
            await userEvent.tab();
            await waitFor(() =>
                expect(email).toHaveAttribute('aria-invalid', 'true')
            );
        });

        await step('The suggestion takes the error away', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Use sam@example.com' })
            );
            await waitFor(() =>
                expect(email).not.toHaveAttribute('aria-invalid')
            );
        });
    },
});
