import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import Button from '@encore/ui/Button';
import Form from '@encore/ui/Form';
import Notice, { type NoticeProps } from '@encore/ui/Notice';
import Text from '@encore/ui/Text';

// The first sign-in fails and the next one works, so the story shows the error open and close.
function SignInForm({ children, detail }: NoticeProps) {
    const [failed, setFailed] = useState(false);

    return (
        <Form
            className="grid w-80 justify-items-start gap-3"
            error={failed ? children : undefined}
            errorDetail={detail}
            onSubmit={(event) => {
                event.preventDefault();
                setFailed((previous) => !previous);
            }}
        >
            <Text render={<p />}>
                Sign in with Spotify to see your music and its lyrics.
            </Text>
            <Button type="submit" variant="primary" tone="accent">
                Sign in with Spotify
            </Button>
        </Form>
    );
}

const meta = {
    title: 'Notice',
    component: Notice,
    args: {
        tone: 'negative',
        children: "Spotify couldn't finish the sign-in.",
        detail: 'Authorization page could not be loaded.',
        open: true,
    },
    argTypes: {
        tone: {
            control: 'select',
            options: ['negative', 'warning', 'info', 'positive', 'hint'],
        },
    },
    render: (args) => (
        <div className="w-80">
            <Notice {...args} />
        </div>
    ),
} satisfies Meta<typeof Notice>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A form shows its error at its end, with the detail of the service under it, and a new try clears it. */
export const SignInError: Story = {
    render: (args) => <SignInForm {...args} />,
    play: async ({ canvas, userEvent, args, step }) => {
        const signIn = canvas.getByRole('button', {
            name: 'Sign in with Spotify',
        });

        await step(
            'A failed sign-in shows an alert with its detail',
            async () => {
                await userEvent.click(signIn);
                const alert = await canvas.findByRole('alert');
                await expect(alert).toHaveTextContent(String(args.children));
                await expect(alert).toHaveTextContent(String(args.detail));
                await waitFor(() => expect(alert).toBeVisible());
            }
        );

        await step('A sign-in that works takes the error away', async () => {
            await userEvent.click(signIn);
            await waitFor(() =>
                expect(canvas.queryByRole('alert')).not.toBeInTheDocument()
            );
        });
    },
};

/** Each tone has its own icon. Only an error is an alert; the other tones are a status, which a screen reader reads politely. */
export const ImportSummary: Story = {
    render: () => (
        <div className="grid w-80">
            <Notice tone="positive">Added 42 songs to Road trip.</Notice>
            <Notice
                tone="warning"
                detail="Spotify has no copy of them in your country."
            >
                3 songs were left out.
            </Notice>
            <Notice tone="info">The playlist shows in Spotify soon.</Notice>
            <Notice tone="hint">Drag a song to change its place.</Notice>
        </div>
    ),
    play: async ({ canvas }) => {
        const statuses = canvas.getAllByRole('status');
        await expect(statuses).toHaveLength(4);
        await expect(canvas.queryByRole('alert')).not.toBeInTheDocument();
        await expect(statuses[1]).toHaveTextContent(
            'Spotify has no copy of them in your country.'
        );
    },
};
