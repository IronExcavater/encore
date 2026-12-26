import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';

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
    },
    argTypes: {
        tone: {
            control: 'select',
            options: ['negative', 'warning', 'info', 'positive', 'hint'],
        },
        // An anchor is an element on the page, so a story sets it in code.
        anchor: { control: false },
    },
    render: (args) => (
        <div className="w-80">
            <Notice {...args} />
        </div>
    ),
});

/**
 * A form floats its error under the button that sent it, with the detail of the service under that. The error covers
 * the line after the form and doesn't move it, and a new try clears it.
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
    play: async ({ canvas, canvasElement, userEvent, args, step }) => {
        // The error floats in a portal outside the canvas, like a tooltip.
        const page = within(canvasElement.ownerDocument.body);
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
                const alert = await page.findByRole('alert');
                await expect(alert).toHaveTextContent(String(args.children));
                await expect(alert).toHaveTextContent(String(args.detail));
                await waitFor(() => expect(alert).toBeVisible());
            }
        );

        await step(
            'The alert floats under the button and moves nothing',
            async () => {
                const alert = page.getByRole('alert');
                // The alert grows from the button as it opens, so the wait covers the motion.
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

        await step(
            'Escape goes on to the page, and the alert stays',
            async () => {
                const presses: KeyboardEvent[] = [];
                const record = (event: KeyboardEvent) => presses.push(event);
                window.addEventListener('keydown', record);
                await userEvent.keyboard('{Escape}');
                window.removeEventListener('keydown', record);
                await expect(presses[0]?.defaultPrevented).toBe(false);
                await expect(page.getByRole('alert')).toBeVisible();
            }
        );

        await step('A sign-in that works takes the error away', async () => {
            await userEvent.click(signIn);
            await waitFor(() =>
                expect(page.queryByRole('alert')).not.toBeInTheDocument()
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

/** An error about something that is over stays until a person dismisses it. */
export const DismissedError = meta.story({
    args: {
        children: 'The capture stopped when the page changed.',
        detail: undefined,
    },
    render: function LostCapture(args) {
        const [open, setOpen] = useState(true);
        return (
            <div className="grid w-80 gap-3">
                <Notice
                    {...args}
                    open={open}
                    onDismiss={() => setOpen(false)}
                />
                <Button>Record</Button>
            </div>
        );
    },
    play: async ({ canvas, userEvent }) => {
        const alert = canvas.getByRole('alert');
        await waitFor(() => expect(alert).toBeVisible());
        await userEvent.click(canvas.getByRole('button', { name: 'Dismiss' }));
        await waitFor(() => expect(alert).not.toBeVisible());
    },
});
