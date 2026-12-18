import { expect, fn, waitFor } from 'storybook/test';

import Card from '@encore/ui/Card';
import ScrollArea from '@encore/ui/ScrollArea';
import Text from '@encore/ui/Text';

import preview from '../.storybook/preview';
import { TRACKS } from './shared';

const meta = preview.meta({
    title: 'ScrollArea',
    component: ScrollArea,
    args: {
        orientation: 'vertical',
        visibility: 'auto',
        focusable: true,
        className: 'h-60 w-80 rounded-medium bg-raised',
        'aria-label': 'Lyrics',
        children: (
            <Text render={<div />} className="grid gap-4 p-4 text-large">
                <p>Paper satellites over the harbour</p>
                <p>Folded from the letters you never sent</p>
                <p>Every light in the city is a question</p>
                <p>Every street a sentence that I meant</p>
                <p>So hold on, hold on to the quiet</p>
                <p>Hold on to the hum of the train</p>
                <p>We were only ever passing through it</p>
                <p>Paper satellites in the rain</p>
                <p>Count the windows on the long way over</p>
                <p>Count the seconds that the signal fades</p>
                <p>I keep the radio low and listen</p>
                <p>For the song you played on better days</p>
            </Text>
        ),
    },
    argTypes: {
        orientation: {
            control: 'inline-radio',
            options: ['vertical', 'horizontal'],
        },
        visibility: { control: 'inline-radio', options: ['auto', 'scroll'] },
        children: { control: false },
    },
});

// The bar is hidden from assistive technology and has no role, so the steps reach it from the viewport.
function findBar(viewport: HTMLElement) {
    const bar = viewport.parentElement?.querySelector<HTMLElement>(
        ':scope > [aria-hidden="true"]'
    );
    const thumb = bar?.firstElementChild;
    if (!bar || !(thumb instanceof HTMLElement)) {
        throw new Error('The scroll area has no bar with a thumb.');
    }
    return { bar, thumb };
}

/** Long lyrics scroll natively in a fixed frame, with a thin bar that shows while the pointer is over the frame or it scrolls. */
export const Lyrics = meta.story({
    args: { onScroll: fn() },
    play: async ({ canvas, userEvent, step, args }) => {
        const viewport = canvas.getByRole('region', {
            name: String(args['aria-label']),
        });
        const { bar, thumb } = findBar(viewport);

        // The browser scrolls a focused area with the keys itself, and synthetic keys don't, so the step checks focus.
        await step('The area is a tab stop while it overflows', async () => {
            await userEvent.tab();
            await expect(viewport).toHaveFocus();
        });

        await step('The thumb follows the scroll position', async () => {
            viewport.scrollTop = viewport.scrollHeight;
            const inset = parseFloat(getComputedStyle(bar).paddingBottom);
            await waitFor(() =>
                expect(
                    Math.abs(
                        bar.getBoundingClientRect().bottom -
                            inset -
                            thumb.getBoundingClientRect().bottom
                    )
                ).toBeLessThanOrEqual(1)
            );
        });

        await step('The app hears the scroll', async () => {
            await waitFor(() => expect(args.onScroll).toHaveBeenCalled());
        });

        await step('A drag on the thumb scrolls the content', async () => {
            // userEvent pointers are not real, so Firefox refuses to capture them, but a real drag captures as normal.
            thumb.setPointerCapture = () => {};
            const before = viewport.scrollTop;
            const rect = thumb.getBoundingClientRect();
            const x = rect.left + rect.width / 2;
            const y = rect.top + rect.height / 2;
            await userEvent.hover(viewport);
            await userEvent.pointer([
                {
                    keys: '[MouseLeft>]',
                    target: thumb,
                    coords: { clientX: x, clientY: y },
                },
                { target: thumb, coords: { clientX: x, clientY: y - 80 } },
                { keys: '[/MouseLeft]', target: thumb },
            ]);
            await waitFor(() =>
                expect(viewport.scrollTop).toBeLessThan(before - 1)
            );
        });

        await step('Other scrollbars take the theme colours', async () => {
            // Engines without the standard property keep their own rules, so the step checks only where it exists.
            if (!CSS.supports('scrollbar-color', 'red blue')) return;
            await expect(
                getComputedStyle(document.documentElement).scrollbarColor
            ).not.toBe('auto');
            await expect(getComputedStyle(viewport).scrollbarWidth).toBe(
                'none'
            );
        });
    },
});

/** A row of new releases scrolls sideways under a bar along its bottom edge. */
export const Shelf = meta.story({
    args: {
        orientation: 'horizontal',
        'aria-label': 'New releases',
        className: 'w-80 rounded-medium bg-raised',
        children: (
            <div className="flex gap-3 p-3">
                {[...TRACKS, ...TRACKS].map((track, index) => (
                    <Card key={index} className="w-32 shrink-0 p-3">
                        <Text className="block font-bold">{track.title}</Text>
                        <Text className="block text-small text-subdued">
                            {track.artist}
                        </Text>
                    </Card>
                ))}
            </div>
        ),
    },
    play: async ({ canvas, step, args }) => {
        const viewport = canvas.getByRole('region', {
            name: String(args['aria-label']),
        });
        const { bar, thumb } = findBar(viewport);

        await step('The thumb follows the scroll position', async () => {
            viewport.scrollLeft = viewport.scrollWidth;
            const inset = parseFloat(getComputedStyle(bar).paddingRight);
            await waitFor(() =>
                expect(
                    Math.abs(
                        bar.getBoundingClientRect().right -
                            inset -
                            thumb.getBoundingClientRect().right
                    )
                ).toBeLessThanOrEqual(1)
            );
        });
    },
});

/** A long queue scrolls a step at a time from the arrows that show while the pointer is on the bar. */
export const QueueArrows = meta.story({
    args: { 'aria-label': 'Queue', 'data-testid': 'queue' },
    play: async ({ canvas, userEvent, step }) => {
        const viewport = canvas.getByRole('region', { name: 'Queue' });
        // The arrows repeat what the keys do, so they have no role and the step finds them in the bar.
        const bar = canvas
            .getByTestId('queue')
            .querySelector<HTMLElement>('[data-part="scrollbar"]');
        const end = bar?.querySelector<HTMLElement>('[data-direction="end"]');
        const start = bar?.querySelector<HTMLElement>(
            '[data-direction="start"]'
        );
        if (!bar || !end || !start) {
            throw new Error('The bar has no arrows.');
        }

        // A synthetic pointer sets no :hover, so the story checks only the rest state of the arrows.
        await step('The arrows hide while the pointer is away', async () => {
            await expect(getComputedStyle(end).opacity).toBe('0');
        });

        await step('An arrow scrolls one step', async () => {
            await userEvent.click(end);
            await waitFor(() =>
                expect(viewport.scrollTop).toBeGreaterThanOrEqual(39)
            );
            await userEvent.click(start);
            await waitFor(() => expect(viewport.scrollTop).toBeLessThan(1));
        });
    },
});

/** A short note fits its frame, so no bar shows. */
export const ShortNote = meta.story({
    args: {
        'aria-label': 'Note',
        'data-testid': 'note',
        children: <Text className="block p-4">One line of notes.</Text>,
    },
    play: async ({ canvas }) => {
        await expect(
            canvas.getByTestId('note').querySelector('[data-part="scrollbar"]')
        ).toBeNull();
    },
});

// The fade of each side is a CSS variable on the viewport, so the steps read how far it reaches.
function readFade(viewport: HTMLElement, side: string) {
    return parseFloat(
        getComputedStyle(viewport).getPropertyValue(`--fade-${side}-size`)
    );
}

/** Lyrics fade out at an edge only while more lines wait past it, and the fade grows as the lines scroll. */
export const FadedLyrics = meta.story({
    args: { fade: true },
    play: async ({ canvas, step, args }) => {
        const viewport = canvas.getByRole('region', {
            name: String(args['aria-label']),
        });

        await step('At the top, only the bottom fades', async () => {
            await waitFor(() =>
                expect(readFade(viewport, 'bottom')).toBeGreaterThan(0)
            );
            await expect(readFade(viewport, 'top')).toBe(0);
        });

        await step(
            'After a scroll, the top fades to its full depth',
            async () => {
                viewport.scrollTop = 100;
                await waitFor(() =>
                    expect(readFade(viewport, 'top')).toBeCloseTo(24, 0)
                );
            }
        );

        await step('At the end, the bottom stops fading', async () => {
            viewport.scrollTop = viewport.scrollHeight;
            await waitFor(() => expect(readFade(viewport, 'bottom')).toBe(0));
        });
    },
});

/** A right-to-left shelf starts at its right edge, so only its left side fades at first, and its thumb starts at the right. */
export const RtlShelf = meta.story({
    args: {
        orientation: 'horizontal',
        fade: true,
        dir: 'rtl',
        'aria-label': 'New releases',
        className: 'w-80 rounded-medium bg-raised',
        children: (
            <div className="flex gap-3 p-3">
                {[...TRACKS, ...TRACKS].map((track, index) => (
                    <Card key={index} className="w-32 shrink-0 p-3">
                        <Text className="block font-bold">{track.title}</Text>
                    </Card>
                ))}
            </div>
        ),
    },
    play: async ({ canvas, args, step }) => {
        const viewport = canvas.getByRole('region', {
            name: String(args['aria-label']),
        });
        const { bar, thumb } = findBar(viewport);

        await step('Only the left side fades at first', async () => {
            await waitFor(() =>
                expect(readFade(viewport, 'left')).toBeGreaterThan(0)
            );
            await expect(readFade(viewport, 'right')).toBe(0);
        });

        await step(
            'The thumb moves to the left end as the shelf scrolls to its end',
            async () => {
                // A right-to-left area scrolls to its end with a negative offset.
                viewport.scrollLeft = -viewport.scrollWidth;
                const inset = parseFloat(getComputedStyle(bar).paddingLeft);
                await waitFor(() =>
                    expect(
                        Math.abs(
                            thumb.getBoundingClientRect().left -
                                (bar.getBoundingClientRect().left + inset)
                        )
                    ).toBeLessThanOrEqual(1)
                );
            }
        );
    },
});
