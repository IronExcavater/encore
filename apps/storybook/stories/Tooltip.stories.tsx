import type { Meta, StoryObj } from '@storybook/react-vite';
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

const meta = {
    title: 'Tooltip',
    component: Tooltip,
    args: {
        children: 'Save to Your Library',
        side: 'top',
        align: 'center',
        gap: 8,
        showArrow: false,
        // The tooltip only shows, so the button's name says the same thing.
        trigger: (
            <Button
                variant="tertiary"
                icon={<Heart />}
                aria-label="Save to Your Library"
            />
        ),
    },
    argTypes: {
        children: { control: 'text' },
        trigger: { control: false },
    },
} satisfies Meta<typeof Tooltip>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Focus shows the tooltip at once, so keyboard users get the hint too, and Escape hides it. */
export const IconButton: Story = {
    play: async ({ canvasElement, userEvent, args }) => {
        const page = within(canvasElement.ownerDocument.body);
        const label = String(args.children);
        await userEvent.tab();
        await waitFor(() => expect(page.getByText(label)).toBeVisible());
        await userEvent.keyboard('{Escape}');
        await waitFor(() =>
            expect(page.queryByText(label)).not.toBeInTheDocument()
        );
    },
};

/**
 * Each player button is the trigger of a Tooltip with no text, so the tooltip shows the button's name. The provider
 * sets the delay for all of them, and after one opens, the next one along the row opens at once.
 */
export const PlayerControls: Story = {
    // The scene builds its own buttons, so the controls of meta don't reach it.
    parameters: { controls: { disable: true } },
    render: () => (
        <TooltipProvider delay={0}>
            <div
                role="group"
                aria-label="Player"
                className="flex items-center gap-1"
            >
                <Tooltip
                    trigger={
                        <Button
                            variant="tertiary"
                            icon={<Shuffle />}
                            aria-label="Shuffle"
                        />
                    }
                />
                <Tooltip
                    trigger={
                        <Button
                            variant="tertiary"
                            icon={<SkipBack />}
                            aria-label="Previous"
                        />
                    }
                />
                <Tooltip
                    trigger={
                        <Button
                            variant="tertiary"
                            icon={<SkipForward />}
                            aria-label="Next"
                        />
                    }
                />
                <Tooltip
                    trigger={
                        <Button
                            variant="tertiary"
                            icon={<Repeat />}
                            aria-label="Repeat"
                        />
                    }
                />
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
};

/**
 * A Popover and a Tooltip share one button: the Tooltip is the Popover's trigger, and the button is the Tooltip's. The
 * Tooltip passes the Popover's props on, so the button opens the popover and still shows its hint.
 */
export const ShareButton: Story = {
    // The scene builds its own button, so the controls of meta don't reach it.
    parameters: { controls: { disable: true } },
    render: () => (
        <Popover
            trigger={
                <Tooltip
                    trigger={
                        <Button
                            variant="tertiary"
                            icon={<Share2 />}
                            aria-label="Share"
                        />
                    }
                />
            }
        >
            <Popover.Title>Share Paper Satellites</Popover.Title>
            <Button>Copy link</Button>
        </Popover>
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
        });
    },
};
