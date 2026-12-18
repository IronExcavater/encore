import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';

import { Code, Info, Link2, ListMusic } from '@encore/icons';
import Button, { type ButtonProps } from '@encore/ui/Button';
import Popover from '@encore/ui/Popover';
import Text from '@encore/ui/Text';

import preview from '../.storybook/preview';
import { findScroller } from './shared';

// The queue button shows how many tracks come next while a pointer rests on it, so it grows on hover.
function QueueButton({
    onPointerEnter,
    onPointerLeave,
    ...props
}: Omit<ButtonProps, 'children' | 'icon'>) {
    const [isHovered, setHovered] = useState(false);

    return (
        <Button
            {...props}
            icon={<ListMusic />}
            onPointerEnter={(event) => {
                setHovered(true);
                onPointerEnter?.(event);
            }}
            onPointerLeave={(event) => {
                setHovered(false);
                onPointerLeave?.(event);
            }}
        >
            {isHovered ? 'Up next: 12 tracks' : 'Up next'}
        </Button>
    );
}

const meta = preview.meta({
    title: 'Popover',
    component: Popover,
    args: {
        trigger: <Button>Share</Button>,
        side: 'bottom',
        align: 'center',
        gap: 8,
        showArrow: false,
        defaultOpen: false,
        children: (
            <>
                <Popover.Title>Share Paper Satellites</Popover.Title>
                <div className="grid gap-2">
                    <Text render={<p />} className="text-small text-subdued">
                        Send the track to a friend, or put it on a page.
                    </Text>
                    <Button
                        variant="primary"
                        tone="accent"
                        size="small"
                        icon={<Link2 />}
                    >
                        Copy link
                    </Button>
                    <Button size="small" icon={<Code />}>
                        Embed track
                    </Button>
                </div>
            </>
        ),
    },
    argTypes: {
        trigger: { control: false },
        children: { control: false },
    },
    parameters: {
        // In Safari, Base UI traps focus with hidden spans that pass focus on at once, which this rule reads as a fault.
        a11y: {
            config: { rules: [{ id: 'aria-hidden-focus', enabled: false }] },
        },
    },
});

/** A click opens the panel and moves focus into it, and Escape closes it. */
export const ShareTrack = meta.story({
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        // The panel is in a portal outside the canvas, so the trigger is the one button in the canvas.
        const trigger = canvas.getByRole('button');

        await step('A click opens the panel, named by its title', async () => {
            await userEvent.click(trigger);
            const panel = await page.findByRole('dialog');
            await expect(panel).toHaveAccessibleName(
                within(panel).getByRole('heading').textContent
            );
            // The panel fades in, so the test waits until it is fully shown.
            await waitFor(() =>
                expect(
                    within(panel).getByRole('button', { name: 'Copy link' })
                ).toBeVisible()
            );
        });

        // Safari doesn't focus a button on a click, so focus can go back to the trigger only after a keyboard opens it.
        await step('Escape closes it', async () => {
            await userEvent.keyboard('{Escape}');
            // The panel stays in the page while it fades out, so the trigger's state shows that it closed.
            await waitFor(() =>
                expect(trigger).toHaveAttribute('aria-expanded', 'false')
            );
        });
    },
});

/** From the keyboard, Enter opens details at the side of the icon button, and Escape closes them and gives focus back. */
export const TrackDetails = meta.story({
    args: {
        trigger: (
            <Button
                variant="tertiary"
                icon={<Info />}
                aria-label="About this track"
            />
        ),
        side: 'right',
        showArrow: true,
        children: (
            <>
                <Popover.Title>About this track</Popover.Title>
                <div className="grid gap-1 text-small">
                    <Text>Written by Mara Hollis and Ada Vale</Text>
                    <Text className="text-subdued">Released 14 March 2026</Text>
                    <Text className="text-subdued">Lyrics from LRCLIB</Text>
                </div>
            </>
        ),
    },
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const trigger = canvas.getByRole('button');

        await step('Enter opens the panel at the side', async () => {
            await userEvent.tab();
            await expect(trigger).toHaveFocus();
            await userEvent.keyboard('{Enter}');
            const panel = await page.findByRole('dialog');
            await expect(
                panel.getBoundingClientRect().left
            ).toBeGreaterThanOrEqual(trigger.getBoundingClientRect().right);
        });

        await step('Escape closes it and focus goes back', async () => {
            await userEvent.keyboard('{Escape}');
            await waitFor(() =>
                expect(trigger).toHaveAttribute('aria-expanded', 'false')
            );
            await waitFor(() => expect(trigger).toHaveFocus());
        });
    },
});

/** Credits in a short popup: the panel stays inside its height, and the keys reach the content below the fold. */
export const LongCredits = meta.story({
    args: {
        trigger: <Button>Credits</Button>,
        className: 'max-h-48',
        children: (
            <>
                <Popover.Title>Credits for Paper Satellites</Popover.Title>
                <div className="grid gap-2 text-small">
                    <Text>Vocals: Mara Hollis</Text>
                    <Text>Guitar: Ada Vale</Text>
                    <Text>Bass: Tomas Reyne</Text>
                    <Text>Drums: Ilse Marrow</Text>
                    <Text>Keys: June Okafor</Text>
                    <Text>Producer: Pell Ashby</Text>
                    <Text>Mixing: Rhea Lund</Text>
                    <Text>Mastering: Owen Tarrant</Text>
                    <Button size="small">Show all credits</Button>
                </div>
            </>
        ),
    },
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const trigger = canvas.getByRole('button', { name: 'Credits' });

        await step('The panel stays inside its height', async () => {
            await userEvent.click(trigger);
            const panel = await page.findByRole('dialog');
            await waitFor(() => expect(panel).toBeVisible());
            // The className arg sets the cap, and browsers round the edge differently.
            await expect(
                panel.getBoundingClientRect().height
            ).toBeLessThanOrEqual(
                parseFloat(getComputedStyle(panel).maxHeight) + 1
            );
        });

        await step(
            'Focus goes to the button below the fold, and the content scrolls to show it',
            async () => {
                const panel = page.getByRole('dialog');
                const button = within(panel).getByRole('button', {
                    name: 'Show all credits',
                });
                await waitFor(() => expect(button).toHaveFocus());
                // A ScrollArea hides the browser's bar, so its viewport has no bar width.
                await expect(
                    getComputedStyle(findScroller(button)).scrollbarWidth
                ).toBe('none');
                await waitFor(() =>
                    expect(
                        button.getBoundingClientRect().bottom
                    ).toBeLessThanOrEqual(
                        panel.getBoundingClientRect().bottom + 1
                    )
                );
                await userEvent.keyboard('{Escape}');
                await waitFor(() =>
                    expect(trigger).toHaveAttribute('aria-expanded', 'false')
                );
            }
        );
    },
});

/** The queue opens from a button that grows on hover. The panel keeps its place when the pointer leaves the button. */
export const QueuePeek = meta.story({
    args: {
        trigger: <QueueButton />,
        steadyAnchor: true,
        children: (
            <>
                <Popover.Title>Up next</Popover.Title>
                <div className="grid gap-1 text-small">
                    <Text>Paper Satellites</Text>
                    <Text>Glass Harbour</Text>
                    <Text>Slow Orbit</Text>
                </div>
            </>
        ),
    },
    play: async ({ canvas, canvasElement, userEvent }) => {
        const page = within(canvasElement.ownerDocument.body);
        const trigger = canvas.getByRole('button');
        await userEvent.click(trigger);
        const panel = await page.findByRole('dialog');
        await waitFor(() => expect(panel).toBeVisible());
        // The panel scales in, so its place counts once the transition ends.
        await Promise.all(
            panel.getAnimations().map((animation) => animation.finished)
        );
        const left = panel.getBoundingClientRect().left;

        await userEvent.unhover(trigger);
        await expect(trigger).toHaveTextContent('Up next');
        await expect(trigger).not.toHaveTextContent('12 tracks');
        // A frame passes so that a popup that follows its trigger would have moved.
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        await expect(
            Math.abs(panel.getBoundingClientRect().left - left)
        ).toBeLessThanOrEqual(1);
    },
});
