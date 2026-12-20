import { useState, type ComponentProps } from 'react';
import { expect, waitFor, within } from 'storybook/test';

import Card from '@encore/ui/Card';
import Carousel from '@encore/ui/Carousel';
import Switch from '@encore/ui/Switch';
import Text from '@encore/ui/Text';

import preview from '../.storybook/preview';
import { findScroller, makeReleases, type Release } from './shared';

const meta = preview.meta({
    component: Carousel<Release>,
    args: {
        getKey: (release) => release.id,
        layout: { itemSize: 140, gap: 12 },
        renderItem: (release) => (
            <Card>
                <img
                    src={release.cover}
                    alt=""
                    className="mb-2 aspect-square w-full rounded-small"
                />
                <Text render={<p />} maxLines={1} className="font-bold">
                    {release.title}
                </Text>
                <Text
                    render={<p />}
                    maxLines={1}
                    className="text-small text-subdued"
                >
                    {release.artist}
                </Text>
            </Card>
        ),
    },
    argTypes: {
        items: { control: false },
        getKey: { control: false },
        renderItem: { control: false },
    },
    render: (args) => (
        <div className="w-80 rounded-medium bg-default p-2">
            <Carousel {...args} className="h-72" />
        </div>
    ),
});

/** New releases on a shelf that turns a page at a time, with the buttons or the page markers. */
export const NewReleases = meta.story({
    args: { 'aria-label': 'New releases', items: makeReleases(20) },
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const shelf = canvas.getByRole('grid', { name: 'New releases' });
        const status = canvas.getByRole('status');
        const previous = canvas.getByRole('button', { name: 'Previous page' });
        const next = canvas.getByRole('button', { name: 'Next page' });
        // The grid scrolls with its albums, so the view is the box that scrolls.
        const view = () => findScroller(shelf).getBoundingClientRect();
        // An album starts the view when its left edge is at the left edge of the view.
        const startsView = (title: string) => {
            const album = within(shelf).getByRole('gridcell', {
                name: new RegExp(`^${title}`),
            });
            const distance = album.getBoundingClientRect().left - view().left;
            return expect(Math.abs(distance)).toBeLessThanOrEqual(1);
        };

        await step(
            'The markers show the place, so no scrollbar shows',
            async () => {
                // The bar has no role, so the step finds it next to the box that scrolls.
                const bar = findScroller(shelf).parentElement?.querySelector(
                    ':scope > [aria-hidden="true"]'
                );
                // The markers show once the pages are measured, and then the bar hides.
                await waitFor(() => expect(bar).not.toBeVisible());
            }
        );

        await step('A page holds the albums that fit', async () => {
            // Two albums of 140px and a gap fit in the shelf, so ten pages hold twenty albums.
            await waitFor(() =>
                expect(status).toHaveTextContent('Page 1 of 10')
            );
            await expect(previous).toBeDisabled();
        });

        await step(
            'The marker of the page in view keeps the shelf snapping',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Page 1' })
                );
                await expect(
                    getComputedStyle(findScroller(shelf)).scrollSnapType
                ).toMatch(/mandatory/);
            }
        );

        await step('Next shows the next page', async () => {
            await userEvent.click(next);
            await waitFor(() => startsView('Northern Static 3'));
            await expect(status).toHaveTextContent('Page 2 of 10');
        });

        await step('A marker goes to its page', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Page 5' })
            );
            // Two albums on a page, so the fifth page starts with the ninth album.
            await waitFor(() => startsView('Glass Harbour 9'));
            await expect(
                canvas.getByRole('button', { name: 'Page 5' })
            ).toHaveAttribute('aria-current', 'true');
        });

        await step(
            'The arrow keys turn the page from its marker, and Tab skips the other markers',
            async () => {
                const five = canvas.getByRole('button', { name: 'Page 5' });
                const six = canvas.getByRole('button', { name: 'Page 6' });
                five.focus();
                await userEvent.keyboard('{ArrowRight}');
                await waitFor(() =>
                    expect(six).toHaveAttribute('aria-current', 'true')
                );
                await expect(six).toHaveFocus();
                await expect(status).toHaveTextContent('Page 6 of 10');

                await userEvent.keyboard('{ArrowLeft}');
                await waitFor(() =>
                    expect(five).toHaveAttribute('aria-current', 'true')
                );
                await expect(five).toHaveFocus();
                await userEvent.tab({ shift: true });
                await expect(
                    canvas.getByRole('button', { name: 'Page 4' })
                ).not.toHaveFocus();
                // No album had focus yet, so focus goes to the first album in view and the page stays.
                await expect(
                    within(shelf).getByRole('gridcell', {
                        name: /^Glass Harbour 9/,
                    })
                ).toHaveFocus();
            }
        );

        await step(
            'A key that turns back at once keeps the page in view',
            async () => {
                const five = canvas.getByRole('button', { name: 'Page 5' });
                // A turn can pause for a frame, so the shelf must rest on the page for two frames.
                const restsOnPage = async () => {
                    const before = findScroller(shelf).scrollLeft;
                    await new Promise(requestAnimationFrame);
                    await new Promise(requestAnimationFrame);
                    await expect(findScroller(shelf).scrollLeft).toBe(before);
                    await startsView('Glass Harbour 9');
                };
                // The race with the scroll is a matter of frames, so the step turns back a few times.
                for (const _ of Array.from({ length: 5 })) {
                    five.focus();
                    await userEvent.keyboard('{ArrowRight}{ArrowLeft}');
                    await waitFor(restsOnPage);
                    await expect(status).toHaveTextContent('Page 5 of 10');
                    // The turn has ended when the shelf snaps again.
                    await waitFor(() =>
                        expect(
                            getComputedStyle(findScroller(shelf)).scrollSnapType
                        ).toMatch(/mandatory/)
                    );
                }
            }
        );

        await step(
            'Each marker is a target of 24px, and the marker in view is wider, so the others move',
            async () => {
                const four = canvas
                    .getByRole('button', { name: 'Page 4' })
                    .getBoundingClientRect();
                await expect(Math.abs(four.width - 24)).toBeLessThanOrEqual(1);
                await expect(Math.abs(four.height - 24)).toBeLessThanOrEqual(1);
                await waitFor(() =>
                    expect(
                        canvas
                            .getByRole('button', { name: 'Page 5' })
                            .getBoundingClientRect().width
                    ).toBeCloseTo(40, 0)
                );
            }
        );

        await step('The last page shows the last album', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Page 10' })
            );
            await waitFor(() => {
                const last = within(shelf).getByRole('gridcell', {
                    name: /^Slow Orbit 20/,
                });
                expect(last.getBoundingClientRect().right).toBeLessThanOrEqual(
                    view().right + 1
                );
            });
            await waitFor(() => expect(next).toBeDisabled());
        });

        await step(
            'Focus goes to Next when Previous reaches the first page',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Page 2' })
                );
                await waitFor(() =>
                    expect(status).toHaveTextContent('Page 2 of 10')
                );
                previous.focus();
                await userEvent.keyboard('{Enter}');
                await waitFor(() => expect(previous).toBeDisabled());
                await waitFor(() =>
                    expect(canvasElement.ownerDocument.activeElement).toBe(next)
                );
            }
        );
    },
});

// A setting turns the pages on after the shelf shows, as a person can change it at any time.
function AutoplaySetting(args: ComponentProps<typeof Carousel<Release>>) {
    const [isOn, setOn] = useState(false);
    return (
        <div className="grid w-80 gap-2 rounded-medium bg-default p-2">
            <Switch
                label="Turn pages by themselves"
                checked={isOn}
                onCheckedChange={setOn}
                className="justify-between"
            />
            <Carousel
                {...args}
                autoplay={isOn ? args.autoplay : 0}
                className="h-72"
            />
        </div>
    );
}

/** Featured playlists turn their pages by themselves once a setting is on, and the Pause button stops them. */
export const FeaturedPlaylists = meta.story({
    args: {
        'aria-label': 'Featured playlists',
        items: makeReleases(8),
        autoplay: 1500,
    },
    render: (args) => <AutoplaySetting {...args} />,
    play: async ({ canvas, userEvent, step }) => {
        const status = canvas.getByRole('status');

        await step('The pages turn once the setting is on', async () => {
            await userEvent.click(
                canvas.getByRole('switch', { name: 'Turn pages by themselves' })
            );
            await waitFor(() =>
                expect(status).toHaveTextContent('Page 2 of 4')
            );
            // The status stays quiet while the pages turn.
            await expect(status).toHaveAttribute('aria-live', 'off');
        });

        await step('Pause stops the pages', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Stop turning pages' })
            );
            await expect(
                canvas.getByRole('button', { name: 'Turn pages' })
            ).toBeInTheDocument();
            await expect(status).toHaveAttribute('aria-live', 'polite');
        });

        await step(
            'Play starts the pages again from the keyboard',
            async () => {
                const play = canvas.getByRole('button', { name: 'Turn pages' });
                // The pointer leaves, so only focus can hold the pages.
                await userEvent.unhover(play);
                canvas.getByRole('button', { name: 'Previous page' }).focus();
                await userEvent.tab({ shift: true });
                await expect(play).toHaveFocus();
                await userEvent.keyboard('{Enter}');
                await waitFor(() =>
                    expect(status).toHaveAttribute('aria-live', 'off')
                );
            }
        );
    },
});
