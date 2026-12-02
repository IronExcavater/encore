import { useState } from 'react';
import { expect, waitFor } from 'storybook/test';

import Button from '@encore/ui/Button';
import Form from '@encore/ui/Form';
import Notice, { type NoticeProps } from '@encore/ui/Notice';
import Text from '@encore/ui/Text';

import preview from '../.storybook/preview';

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

const meta = preview.meta({
    title: 'Notice',
    component: Notice,
    args: {
        tone: 'negative',
        children: "Spotify couldn't finish the sign-in.",
        detail: 'Authorization page could not be loaded.',
        open: true,
        layout: 'inline',
    },
    argTypes: {
        tone: {
            control: 'select',
            options: ['negative', 'warning', 'info', 'positive', 'hint'],
        },
    },
    // A callout floats under the box that holds it, so the box is relative.
    render: (args) => (
        <div className="relative w-80">
            <Notice {...args} />
        </div>
    ),
});

/**
 * A form shows its error in a callout that floats under the form, with the detail of the service under it. The callout
 * covers the line after the form and doesn't move it, and a new try clears it.
 */
export const SignInError = meta.story({
    render: (args) => (
        <div className="grid w-80 gap-3">
            <SignInForm {...args} />
            <Text render={<p />} className="text-small text-subdued">
                Encore only reads what you play. It never posts for you.
            </Text>
        </div>
    ),
    play: async ({ canvas, userEvent, args, step }) => {
        const signIn = canvas.getByRole('button', {
            name: 'Sign in with Spotify',
        });
        const after = canvas.getByText(/never posts/);
        // The canvas centres the scene and a font can load late, so the test measures from the button, not the page.
        const measureGap = () =>
            after.getBoundingClientRect().top -
            signIn.getBoundingClientRect().bottom;
        const gap = measureGap();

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

        await step(
            'The alert floats under the form and moves nothing',
            async () => {
                const alert = canvas.getByRole('alert');
                // The alert slides down a little as it opens, so the wait covers the slide.
                await waitFor(() =>
                    expect(
                        alert.getBoundingClientRect().top
                    ).toBeGreaterThanOrEqual(
                        signIn.getBoundingClientRect().bottom - 1
                    )
                );
                await expect(Math.abs(measureGap() - gap)).toBeLessThanOrEqual(
                    1
                );
            }
        );

        await step('A sign-in that works takes the error away', async () => {
            await userEvent.click(signIn);
            await waitFor(() =>
                expect(canvas.queryByRole('alert')).not.toBeInTheDocument()
            );
        });
    },
});

/** Each tone has its own icon. Only an error is an alert; the other tones are a status, which a screen reader reads politely. */
export const ImportSummary = meta.story({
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
});
