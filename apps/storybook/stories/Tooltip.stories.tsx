import { expect, waitFor, within } from 'storybook/test';

import {
    Heart,
    Repeat,
    Share2,
    Shuffle,
    SkipBack,
    SkipForward,
} from '@encore/icons';
import Button from '@encore/ui/Button';
import Popover from '@encore/ui/Popover';
import Tooltip from '@encore/ui/Tooltip';
import TooltipProvider from '@encore/ui/TooltipProvider';

import preview from '../.storybook/preview';

const meta = preview.meta({
    title: 'Tooltip',
    component: Tooltip,
    args: {
        label: 'Save to Your Library',
        side: 'top',
        align: 'center',
        gap: 8,
        showArrow: false,
        // The tooltip only shows, so the button's name says the same thing.
        children: (
            <Button
                variant="tertiary"
                icon={<Heart />}
                aria-label="Save to Your Library"
            />
        ),
    },
    argTypes: {
        label: { control: 'text' },
        children: { control: false },
    },
});

/** Focus shows the tooltip at once, so keyboard users get the hint too, and Escape hides it. */
export const IconButton = meta.story({
    play: async ({ canvasElement, userEvent, args }) => {
        const page = within(canvasElement.ownerDocument.body);
        const label = String(args.label);
        await userEvent.tab();
        await waitFor(() => expect(page.getByText(label)).toBeVisible());
        await userEvent.keyboard('{Escape}');
        await waitFor(() =>
            expect(page.queryByText(label)).not.toBeInTheDocument()
        );
    },
});

/** A long label can grow to the width of a wide trigger, so the full title of a track wraps less. */
export const FullTitle = meta.story({
    args: {
        label: 'Lanterns over the Harbour (Live at the Royal Albert Hall, 2019 Remaster) by Kite and the Tide',
        children: (
            <Button variant="tertiary" className="w-96">
                Lanterns over the Harbour (Live at the Royal Albert Hall, 2019
                Remaster)
            </Button>
        ),
    },
    play: async ({ canvas, canvasElement, userEvent, args }) => {
        const page = within(canvasElement.ownerDocument.body);
        const button = canvas.getByRole('button');
        await userEvent.tab();
        const label = await page.findByText(String(args.label));
        await waitFor(() => expect(label).toBeVisible());
        const width = label.getBoundingClientRect().width;
        // A tooltip alone stops at 240px, with 8px of padding on each side.
        await expect(width).toBeGreaterThan(240 - 16);
        await expect(width).toBeLessThanOrEqual(
            button.getBoundingClientRect().width + 1
        );
    },
});

/**
 * Each player button sits in a Tooltip with no `label`, so the tooltip shows the button's name. The provider sets the
 * delay for all of them, and after one opens, the next one along the row opens at once.
 */
export const PlayerControls = meta.story({
    // The scene builds its own buttons, so the controls of meta don't reach it.
    parameters: { controls: { disable: true } },
    render: () => (
        <TooltipProvider delay={0}>
            <div
                role="group"
                aria-label="Player"
                className="flex items-center gap-1"
            >
                <Tooltip>
                    <Button
                        variant="tertiary"
                        icon={<Shuffle />}
                        aria-label="Shuffle"
                    />
                </Tooltip>
                <Tooltip>
                    <Button
                        variant="tertiary"
                        icon={<SkipBack />}
                        aria-label="Previous"
                    />
                </Tooltip>
                <Tooltip>
                    <Button
                        variant="tertiary"
                        icon={<SkipForward />}
                        aria-label="Next"
                    />
                </Tooltip>
                <Tooltip>
                    <Button
                        variant="tertiary"
                        icon={<Repeat />}
                        aria-label="Repeat"
                    />
                </Tooltip>
            </div>
        </TooltipProvider>
    ),
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);

        await step('The provider sets the delay of every tooltip', async () => {
            await userEvent.hover(
                canvas.getByRole('button', { name: 'Repeat' })
            );
            // The provider asks for no delay, so the tooltip shows well before a tooltip's own delay would end.
            await waitFor(
                () => expect(page.getByText('Repeat')).toBeInTheDocument(),
                {
                    timeout: 450,
                }
            );
            await userEvent.unhover(
                canvas.getByRole('button', { name: 'Repeat' })
            );
        });

        await step('Focus moves the tooltip along the row', async () => {
            await userEvent.tab();
            await waitFor(() =>
                expect(page.getByText('Shuffle')).toBeVisible()
            );
            await userEvent.tab();
            await waitFor(() =>
                expect(page.getByText('Previous')).toBeVisible()
            );
            await waitFor(() =>
                expect(page.queryByText('Shuffle')).not.toBeInTheDocument()
            );
        });
    },
});

/**
 * A Popover and a Tooltip share one button: the Tooltip is the Popover's trigger, and it wraps the button. The
 * Tooltip passes the Popover's props on, so the button opens the popover and still shows its hint.
 */
export const ShareButton = meta.story({
    // The scene builds its own button, so the controls of meta don't reach it.
    parameters: { controls: { disable: true } },
    render: () => (
        <div
            role="group"
            aria-label="Track actions"
            className="flex items-center gap-1"
        >
            <Popover
                trigger={
                    <Tooltip>
                        <Button
                            variant="tertiary"
                            icon={<Share2 />}
                            aria-label="Share"
                        />
                    </Tooltip>
                }
            >
                <Popover.Title>Share Paper Satellites</Popover.Title>
                <Button>Copy link</Button>
            </Popover>
            <Tooltip>
                <Button
                    variant="tertiary"
                    icon={<Heart />}
                    aria-label="Save to Your Library"
                />
            </Tooltip>
        </div>
    ),
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const button = canvas.getByRole('button', { name: 'Share' });

        await step('The tooltip names the button', async () => {
            await userEvent.hover(button);
            await waitFor(() => expect(page.getByText('Share')).toBeVisible());
        });

        await step('A click opens the popover', async () => {
            await userEvent.click(button);
            const dialog = await page.findByRole('dialog');
            // The popover fades in, so the wait covers the fade.
            await waitFor(() =>
                expect(
                    within(dialog).getByRole('button', { name: 'Copy link' })
                ).toBeVisible()
            );
            // The open popover gives the button aria-expanded, so its tooltip fades out and stays shut.
            await waitFor(() =>
                expect(page.queryByText('Share')).not.toBeInTheDocument()
            );
        });

        await step(
            'A click outside gives focus back without a ring or a tooltip',
            async () => {
                await userEvent.click(canvasElement.ownerDocument.body);
                await waitFor(() =>
                    expect(button).toHaveAttribute('aria-expanded', 'false')
                );
                await waitFor(() => expect(button).toHaveFocus());
                await expect(button.matches(':focus-visible')).toBe(false);
                await expect(page.queryByText('Share')).not.toBeInTheDocument();
            }
        );

        await step(
            'A click on another control closes it and keeps focus there',
            async () => {
                const save = canvas.getByRole('button', {
                    name: 'Save to Your Library',
                });
                await userEvent.click(button);
                await page.findByRole('dialog');
                await userEvent.click(save);
                // Focus moves after the panel closes, so the check waits until the panel is gone.
                await waitFor(() =>
                    expect(page.queryByRole('dialog')).not.toBeInTheDocument()
                );
                await expect(save).toHaveFocus();
            }
        );

        await step(
            'The tooltip shows when the pointer comes back',
            async () => {
                await userEvent.hover(button);
                await waitFor(() =>
                    expect(page.getByText('Share')).toBeVisible()
                );
            }
        );
    },
});
