import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import Card from '@return-spotify-lyrics/ui/Card';
import ScrollArea from '@return-spotify-lyrics/ui/ScrollArea';
import Text from '@return-spotify-lyrics/ui/Text';

import { lengthControl } from './controls';
import { TRACKS } from './shared';

const meta = {
    title: 'ScrollArea',
    component: ScrollArea,
    args: {
        orientation: 'vertical',
        layout: 'overlay',
        visibility: 'auto',
        trackClick: 'jump',
        fade: false,
        size: 6,
        hoverSize: 10,
        inset: 2,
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
                <p>So hold on, hold on to the quiet</p>
                <p>Paper satellites in the rain</p>
            </Text>
        ),
    },
    argTypes: {
        orientation: {
            control: 'inline-radio',
            options: ['vertical', 'horizontal', 'both'],
        },
        layout: { control: 'inline-radio', options: ['overlay', 'gutter'] },
        visibility: {
            control: 'inline-radio',
            options: ['always', 'auto', 'scroll', 'hidden'],
        },
        trackClick: { control: 'inline-radio', options: ['jump', 'page'] },
        fade: lengthControl,
        size: lengthControl,
        hoverSize: lengthControl,
        inset: lengthControl,
        children: { control: false },
    },
} satisfies Meta<typeof ScrollArea>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Long lyrics scroll natively in a fixed frame, with a thin bar that shows while the pointer is over the frame or it scrolls. */
export const Lyrics: Story = {
    args: { trackClick: 'page' },
    play: async ({ canvas, userEvent, step, args }) => {
        const viewport = canvas.getByRole('region', {
            name: String(args['aria-label']),
        });
        // The bar is hidden from assistive technology and has no role, so the steps reach it from the viewport.
        const bar = viewport.parentElement?.querySelector<HTMLElement>(
            ':scope > [aria-hidden="true"]'
        );
        const thumb = bar?.firstElementChild;
        await expect(thumb).toBeInstanceOf(HTMLElement);
        if (!bar || !(thumb instanceof HTMLElement)) return;

        // The browser scrolls a focused area with the keys itself, and synthetic keys don't, so the probe checks that.
        await step('The area is a tab stop while it overflows', async () => {
            await userEvent.tab();
            await expect(viewport).toHaveFocus();
        });

        await step('The thumb follows the scroll position', async () => {
            viewport.scrollTop = viewport.scrollHeight;
            const inset = Number(args.inset);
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
                {
                    target: thumb,
                    coords: { clientX: x, clientY: y - 80 },
                },
                { keys: '[/MouseLeft]', target: thumb },
            ]);
            await waitFor(() =>
                expect(viewport.scrollTop).toBeLessThan(before - 1)
            );
        });

        await step('A press on the track pages towards it', async () => {
            viewport.scrollTop = 0;
            // userEvent pointers are not real, so Firefox refuses to capture them, but a real press captures as normal.
            bar.setPointerCapture = () => {};
            await userEvent.hover(viewport);
            const rect = bar.getBoundingClientRect();
            // A page is most of the viewport, as in Chromium, so a little of the last page stays in view.
            const page = viewport.clientHeight * 0.875;
            await userEvent.pointer([
                {
                    keys: '[MouseLeft>]',
                    target: bar,
                    coords: {
                        clientX: rect.left + rect.width / 2,
                        clientY: rect.bottom - 8,
                    },
                },
                { keys: '[/MouseLeft]', target: bar },
            ]);
            await waitFor(() =>
                expect(Math.abs(viewport.scrollTop - page)).toBeLessThanOrEqual(
                    1
                )
            );
        });

        await step('A right click on the track does nothing', async () => {
            viewport.scrollTop = 0;
            await userEvent.hover(viewport);
            const rect = bar.getBoundingClientRect();
            await userEvent.pointer({
                keys: '[MouseRight]',
                target: bar,
                coords: {
                    clientX: rect.left + rect.width / 2,
                    clientY: rect.bottom - 8,
                },
            });
            await expect(viewport.scrollTop).toBe(0);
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
};

/** A row of new releases scrolls sideways, and fades at an edge only while more content is past it. */
export const Shelf: Story = {
    args: {
        orientation: 'horizontal',
        fade: true,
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
        const fade = (edge: 'start' | 'end') =>
            getComputedStyle(viewport)
                .getPropertyValue(`--scroll-area-fade-x-${edge}`)
                .trim();

        await step('The fade shows only where more content is', async () => {
            await waitFor(() => {
                expect(fade('start')).toBe('0px');
                expect(fade('end')).toBe('24px');
            });
            viewport.scrollLeft = viewport.scrollWidth;
            await waitFor(() => {
                expect(fade('start')).toBe('24px');
                expect(fade('end')).toBe('0px');
            });
        });
    },
};

/** A track list wider and taller than its frame scrolls both ways. The gutter keeps its rows clear of the bars. */
export const Table: Story = {
    args: {
        orientation: 'both',
        layout: 'gutter',
        visibility: 'always',
        'aria-label': 'Track list',
        className: 'h-60 w-80 rounded-medium bg-raised',
        children: (
            <div className="grid w-[560px] grid-cols-[2rem_1fr_1fr_3rem] gap-x-4 gap-y-3 p-3">
                {Array.from({ length: 20 }, (_, index) => {
                    const track = TRACKS[index % TRACKS.length];
                    return [
                        <Text key={`n${index}`} className="text-subdued">
                            {index + 1}
                        </Text>,
                        <Text key={`t${index}`}>{track?.title}</Text>,
                        <Text key={`a${index}`} className="text-subdued">
                            {track?.artist}
                        </Text>,
                        <Text key={`l${index}`} className="text-subdued">
                            3:{String(10 + index).padStart(2, '0')}
                        </Text>,
                    ];
                })}
            </div>
        ),
    },
    play: async ({ canvas, step, args }) => {
        const viewport = canvas.getByRole('region', {
            name: String(args['aria-label']),
        });
        // The bars and the corner are hidden from assistive technology, so the steps reach them from the area.
        const area = viewport.parentElement;
        const bars = [
            ...(area?.querySelectorAll(':scope > [aria-hidden="true"]') ?? []),
        ];
        const [vertical, horizontal] = bars.map((bar) =>
            bar.getBoundingClientRect()
        );

        // Rows show only inside the viewport, so a viewport that ends before each bar keeps every row clear of it.
        await step('The gutter keeps the rows clear of the bars', async () => {
            viewport.scrollLeft = 60;
            viewport.scrollTop = 40;
            const rect = viewport.getBoundingClientRect();
            expect(rect.right <= (vertical?.left ?? 0) + 1).toBe(true);
            expect(rect.bottom <= (horizontal?.top ?? 0) + 1).toBe(true);
        });

        await step('The corner fills where the bars meet', async () => {
            const corner = area?.lastElementChild?.getBoundingClientRect();
            expect(
                corner && vertical && Math.abs(corner.width - vertical.width)
            ).toBeLessThanOrEqual(1);
            expect(
                corner &&
                    horizontal &&
                    Math.abs(corner.height - horizontal.height)
            ).toBeLessThanOrEqual(1);
        });
    },
};
