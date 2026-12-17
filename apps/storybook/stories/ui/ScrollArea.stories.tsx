import { expect, fn, waitFor } from 'storybook/test';

import Card from '@encore/ui/Card';
import ScrollArea from '@encore/ui/ScrollArea';
import Text from '@encore/ui/Text';

import preview from '../../.storybook/preview';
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
