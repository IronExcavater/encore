import { expect, waitFor, within } from 'storybook/test';

import Breadcrumb from '@encore/ui/Breadcrumb';
import Link from '@encore/ui/Link';
import ResizeBox from '@encore/ui/ResizeBox';

import preview from '../.storybook/preview';

const meta = preview.meta({
    component: Breadcrumb,
    // A centred box moves each edge half as far as the key step, so the panel stays at the top left.
    parameters: { layout: 'padded' },
    args: {
        moreLabel: 'Show more pages',
    },
});

/**
 * The trail of an album page in a side panel that a person resizes. When the panel is too narrow, the pages after
 * Home fold into a menu, and Home and the album always show.
 */
export const ResizablePanel = meta.story({
    render: (args) => (
        <ResizeBox defaultValue={{ width: 480, height: 48 }} edges={['right']}>
            <Breadcrumb {...args} className="w-full">
                <Link href="#home">Home</Link>
                <Link href="#library">Library</Link>
                <Link href="#artists">Artists</Link>
                <Link href="#lumen-fields">Lumen Fields</Link>
                <Link href="#paper-satellites">Paper Satellites</Link>
            </Breadcrumb>
        </ResizeBox>
    ),
    play: async ({ args, canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const handle = canvas.getByRole('separator', { name: 'Resize right' });
        const findMore = () =>
            canvas.queryByRole('button', { name: args.moreLabel });
        const home = () => canvas.getByRole('link', { name: 'Home' });
        let spacing = 0;

        await step('Every page shows when the trail fits', async () => {
            await expect(
                canvas.getByRole('navigation', { name: 'Breadcrumbs' })
            ).toBeVisible();
            await expect(
                canvas.getByRole('link', { name: 'Library' })
            ).toBeVisible();
            await expect(
                canvas.getByRole('link', { name: 'Paper Satellites' })
            ).toHaveAttribute('aria-current', 'page');
            await expect(findMore()).toBeNull();
            spacing =
                canvas
                    .getByRole('link', { name: 'Library' })
                    .getBoundingClientRect().left -
                home().getBoundingClientRect().right;
        });

        await step('A narrow panel folds the pages after Home', async () => {
            handle.focus();
            await userEvent.keyboard('{Shift>}{ArrowLeft>5/}{/Shift}');
            await waitFor(() => expect(findMore()).toBeVisible());
            await expect(
                canvas.queryByRole('link', { name: 'Library' })
            ).toBeNull();
            await expect(
                canvas.getByRole('link', { name: 'Home' })
            ).toBeVisible();
            await expect(
                canvas.getByRole('link', { name: 'Paper Satellites' })
            ).toBeVisible();
            // The menu's icon sits as far from its separator as a page name does.
            const icon = findMore()!
                .querySelector('svg')!
                .getBoundingClientRect();
            await expect(
                Math.abs(
                    icon.left - home().getBoundingClientRect().right - spacing
                )
            ).toBeLessThanOrEqual(1);
        });

        await step('The menu lists the folded pages', async () => {
            const more = findMore()!;
            await userEvent.click(more);
            await expect(
                await page.findByRole('menuitem', { name: 'Library' })
            ).toHaveAttribute('href', '#library');
            await userEvent.keyboard('{Escape}');
            await waitFor(() => expect(more).toHaveFocus());
        });

        await step(
            'A very narrow panel keeps a piece of Home, so the trail never starts with a separator',
            async () => {
                handle.focus();
                await userEvent.keyboard('{Shift>}{ArrowLeft>4/}{/Shift}');
                await waitFor(() =>
                    expect(
                        canvas
                            .getByRole('navigation', { name: 'Breadcrumbs' })
                            .getBoundingClientRect().width
                    ).toBeLessThan(180)
                );
                await expect(
                    home().getBoundingClientRect().width
                ).toBeGreaterThanOrEqual(16);
                await userEvent.keyboard('{Shift>}{ArrowRight>4/}{/Shift}');
            }
        );

        await step('A wide panel shows every page again', async () => {
            handle.focus();
            await userEvent.keyboard('{Shift>}{ArrowRight>5/}{/Shift}');
            await waitFor(() =>
                expect(
                    canvas.getByRole('link', { name: 'Library' })
                ).toBeVisible()
            );
            await expect(findMore()).toBeNull();
        });
    },
});

/**
 * A playlist in a narrow popup, where even the folded trail is too wide. The first page truncates, and the current
 * page keeps its whole name.
 */
export const LongNames = meta.story({
    render: (args) => (
        <Breadcrumb {...args} className="w-60">
            <Link href="#saved">Everything I saved this year</Link>
            <Link href="#playlists">Playlists</Link>
            <Link href="#night-drives">Night Drives</Link>
        </Breadcrumb>
    ),
    play: async ({ canvas }) => {
        const first = canvas.getByRole('link', {
            name: 'Everything I saved this year',
        });
        const current = canvas.getByRole('link', { name: 'Night Drives' });
        await waitFor(() =>
            expect(first.scrollWidth).toBeGreaterThan(first.clientWidth)
        );
        await expect(current.scrollWidth).toBeLessThanOrEqual(
            current.clientWidth + 1
        );
        await expect(current).toBeVisible();
    },
});

/** An album opened from Home. A trail of two pages never folds, so the album name takes the space a menu would. */
export const AlbumFromHome = meta.story({
    render: (args) => (
        <Breadcrumb {...args} className="w-60">
            <Link href="#home">Home</Link>
            <Link href="#lanterns">Lanterns over the Harbour</Link>
        </Breadcrumb>
    ),
    play: async ({ canvas }) => {
        const current = canvas.getByRole('link', {
            name: 'Lanterns over the Harbour',
        });
        await expect(current.scrollWidth).toBeLessThanOrEqual(
            current.clientWidth + 1
        );
    },
});
