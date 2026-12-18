import { expect, waitFor, within } from 'storybook/test';

import { BadgeCheck, Headphones } from '@encore/icons';
import Badge from '@encore/ui/Badge';
import type { Side } from '@encore/ui/geometry';
import Link from '@encore/ui/Link';
import Marquee from '@encore/ui/Marquee';
import Text from '@encore/ui/Text';

import preview from '../../.storybook/preview';
import { lengthControl } from './controls';

const meta = preview.meta({
    title: 'Marquee',
    component: Marquee,
    // The component defaults give every control a value. The delay and the rest depend on other props, so they start empty.
    args: {
        children: 'Paper Satellites (Northern Static Remix) · The Quiet Hours',
        direction: 'start',
        motion: 'loop',
        fill: false,
        play: 'auto',
        speed: 40,
        separator: { variant: 'dot', gap: 12 },
        fadeDepth: 24,
    },
    argTypes: {
        children: { control: 'text' },
        separator: { control: 'object' },
        fadeDepth: lengthControl,
    },
    // A marquee shows a title that is too long for its row, like the track in the player.
    render: (args) => (
        <div className="flex w-64 items-center gap-3 rounded-medium bg-raised p-2 text-medium">
            <div className="size-10 shrink-0 rounded-small bg-overlay" />
            <div className="min-w-0 flex-1">
                {/* A Marquee has no role, so the tests find it by its test ID. */}
                <Marquee
                    {...args}
                    className={`font-bold ${args.className ?? ''}`}
                    data-testid="marquee"
                />
                <Text className="block text-small text-subdued">
                    The Quiet Hours
                </Text>
            </div>
        </div>
    ),
});

function expectToMove(element: HTMLElement) {
    const start = element.getBoundingClientRect();
    return waitFor(() => {
        const { x, y } = element.getBoundingClientRect();
        expect(Math.hypot(x - start.x, y - start.y)).toBeGreaterThan(2);
    });
}

// Each edge has a registered size property, which is how far its fade goes in.
function readFade(marquee: HTMLElement, side: Side) {
    return getComputedStyle(marquee).getPropertyValue(`--fade-${side}-size`);
}

/** Before the title moves, only its end fades, and the start fades as the title moves out under it. */
export const NowPlaying = meta.story({
    play: async ({ canvas, args, step }) => {
        const marquee = canvas.getByTestId('marquee');
        const depth = `${String(args.fadeDepth)}px`;
        // The copy is hidden from assistive technology, so a person hears the text once.
        await waitFor(() =>
            expect(canvas.getAllByText(String(args.children))).toHaveLength(2)
        );
        const [original] = canvas.getAllByText(String(args.children));

        await step('Only the end fades before it moves', async () => {
            await expect(readFade(marquee, 'left')).toBe('0px');
            await expect(readFade(marquee, 'right')).toBe(depth);
        });

        await step('The fade shows at once, with no transition', async () => {
            const transitions = marquee
                .getAnimations()
                .filter((animation) => animation instanceof CSSTransition);
            await expect(transitions).toHaveLength(0);
        });

        await step('The start fades once the title moves', async () => {
            await expectToMove(original!);
            await waitFor(() => expect(readFade(marquee, 'left')).toBe(depth));
        });
    },
});

export const Fits = meta.story({
    args: { children: 'Slow Orbit' },
    play: async ({ canvas, args }) => {
        await expect(canvas.getAllByText(String(args.children))).toHaveLength(
            1
        );
    },
});

/** Fill loops short content too, with copies and a separator of any variant between them. */
export const Fill = meta.story({
    args: {
        children: 'Slow Orbit',
        fill: true,
        separator: { variant: 'cross', gap: 16 },
    },
    play: async ({ canvas, args }) => {
        // Short content needs several copies to fill the box with no gap.
        await waitFor(() =>
            expect(
                canvas.getAllByText(String(args.children)).length
            ).toBeGreaterThan(2)
        );
        const [original] = canvas.getAllByText(String(args.children));
        await expectToMove(original!);
    },
});

/** Right-to-left text reads on to the left, so the loop moves right, and a bounce starts at the right. */
export const RightToLeft = meta.story({
    args: { children: 'שירים על המים בלילה, ואורות הנמל עד הבוקר' },
    play: async ({ canvas, args }) => {
        const marquee = canvas.getByTestId('marquee');
        await waitFor(() =>
            expect(canvas.getAllByText(String(args.children))).toHaveLength(2)
        );
        // The text starts at the right, so only the left edge fades before it moves.
        await expect(readFade(marquee, 'right')).toBe('0px');
        await expect(readFade(marquee, 'left')).toBe(
            `${String(args.fadeDepth)}px`
        );
        const [original] = canvas.getAllByText(String(args.children));
        const start = original!.getBoundingClientRect().x;
        await waitFor(() =>
            expect(original!.getBoundingClientRect().x).toBeGreaterThan(
                start + 2
            )
        );
    },
});

/** Up and down move the content through the height of the marquee, like lyrics. A one-line box keeps its line clear of the fades. */
export const Vertical = meta.story({
    args: { direction: 'up', className: 'h-5' },
    play: async ({ canvas, args }) => {
        const marquee = canvas.getByTestId('marquee');
        await waitFor(() =>
            expect(canvas.getAllByText(String(args.children))).toHaveLength(2)
        );
        // The first line shows at the top, so only the bottom edge fades before it moves.
        await expect(readFade(marquee, 'top')).toBe('0px');
        // The box is one line tall, so the fade keeps to a quarter of it and the line stays clear.
        const height = marquee.getBoundingClientRect().height;
        await expect(parseFloat(readFade(marquee, 'bottom'))).toBeCloseTo(
            height / 4,
            0
        );
        const [original] = canvas.getAllByText(String(args.children));
        await expectToMove(original!);
    },
});

/** A bounce rests at each end, and a loop waits only once before it starts. An edge fades only while text hides past it. */
export const Bounce = meta.story({
    args: { motion: 'bounce' },
    play: async ({ canvas, args, step }) => {
        const marquee = canvas.getByTestId('marquee');
        const text = canvas.getByText(String(args.children));
        const depth = `${String(args.fadeDepth)}px`;

        await step('At the start, only the end fades', async () => {
            await waitFor(() => expect(readFade(marquee, 'right')).toBe(depth));
            await expect(readFade(marquee, 'left')).toBe('0px');
        });

        await step('Both edges fade while it moves', async () => {
            await expectToMove(text);
            await waitFor(() => expect(readFade(marquee, 'left')).toBe(depth));
            await expect(readFade(marquee, 'right')).toBe(depth);
            await expect(
                canvas.getAllByText(String(args.children))
            ).toHaveLength(1);
        });
    },
});

/** A pointer starts the title, and when it leaves, the title and its start fade slide back together. */
export const PlayOnHover = meta.story({
    args: { play: 'hover' },
    play: async ({ canvas, userEvent, args, step }) => {
        const marquee = canvas.getByTestId('marquee');
        const depth = `${String(args.fadeDepth)}px`;
        const [original] = await canvas.findAllByText(String(args.children));
        const start = original!.getBoundingClientRect().x;

        await step('A pointer starts the title', async () => {
            await userEvent.hover(marquee);
            await expectToMove(original!);
            await waitFor(() => expect(readFade(marquee, 'left')).toBe(depth));
        });

        await step(
            'A leave slides the start fade out, not at once',
            async () => {
                await userEvent.unhover(marquee);
                await waitFor(() => {
                    const size = parseFloat(readFade(marquee, 'left'));
                    expect(size).toBeGreaterThan(0);
                    expect(size).toBeLessThan(parseFloat(depth));
                });
                await waitFor(() =>
                    expect(readFade(marquee, 'left')).toBe('0px')
                );
            }
        );

        await step('The title is back at its start', async () => {
            await waitFor(() =>
                expect(
                    Math.abs(original!.getBoundingClientRect().x - start)
                ).toBeLessThanOrEqual(1)
            );
        });
    },
});

export const SharedStates = meta.story({
    args: {
        children: (
            <>
                <Link href="#track" underline="always">
                    Paper Satellites
                </Link>{' '}
                <span>(Northern Static Remix)</span>
                {' · '}
                {/* The link takes its colour from the span, so a hover can turn it white. */}
                <span className="text-subdued">
                    <Link href="#artist" underline="always">
                        The Quiet Hours
                    </Link>
                </span>
            </>
        ),
    },
    play: async ({ canvas, userEvent, step }) => {
        const marquee = canvas.getByTestId('marquee');
        const artists = await waitFor(() => {
            const links = within(marquee).getAllByText('The Quiet Hours');
            expect(links).toHaveLength(2);
            return links;
        });
        const [original, copy] = artists;

        await step('A hover on a copy shows on the original too', async () => {
            const colour = getComputedStyle(original!).color;
            await userEvent.hover(copy!);
            await waitFor(() =>
                expect(getComputedStyle(original!).color).not.toBe(colour)
            );
            await userEvent.unhover(copy!);
        });

        await step('Tab reaches each link once', async () => {
            await userEvent.tab();
            await expect(
                canvas.getByRole('link', { name: /Paper Satellites/ })
            ).toHaveFocus();
            await userEvent.tab();
            await expect(original).toHaveFocus();
            await userEvent.tab();
            await expect(marquee).not.toContainElement(
                document.activeElement as HTMLElement
            );
        });

        await step('A selection in a copy shows in the original', async () => {
            const [, remix] = within(marquee).getAllByText(
                '(Northern Static Remix)'
            );
            await userEvent.pointer([
                { target: remix!, offset: 1, keys: '[MouseLeft>]' },
                { target: remix!, offset: 9 },
                { keys: '[/MouseLeft]' },
            ]);
            await waitFor(() =>
                expect(CSS.highlights.get('copy-selection')?.size).toBe(1)
            );
        });
    },
});

/**
 * The worst case: a link, an icon, a Badge, emoji, combining marks, CJK and right-to-left text in one loop. The copies
 * stay hidden, so a person reaches the link once, and the marquee stays in its row.
 */
export const WackyContent = meta.story({
    args: {
        children: (
            <>
                <Headphones aria-hidden />{' '}
                <Link href="https://open.spotify.com/artist/sigur-ros">
                    Sigur Rós
                </Link>{' '}
                – Hoppípolla (Live at 坂本龍一&apos;s 港の夜){' '}
                <BadgeCheck role="img" aria-label="Verified artist" /> · שירים
                על המים · ليلة في الميناء · 👩‍👩‍👧‍👦🏳️‍🌈 · Z̷̢a̶͙l̸̨g̵̣o̷͚ <Badge>Explicit</Badge>
            </>
        ),
    },
    argTypes: { children: { control: false } },
    play: async ({ canvas, userEvent, step }) => {
        const marquee = canvas.getByTestId('marquee');
        const link = await canvas.findByRole('link', { name: /Sigur Rós/ });

        await step('A person finds one link and one icon', async () => {
            await expect(canvas.getAllByRole('link')).toHaveLength(1);
            await expect(
                canvas.getAllByRole('img', { name: 'Verified artist' })
            ).toHaveLength(1);
        });

        await step('Tab reaches the link once', async () => {
            await userEvent.tab();
            await expect(link).toHaveFocus();
            await userEvent.tab();
            await expect(marquee).not.toContainElement(
                document.activeElement as HTMLElement
            );
        });

        await step('It stays on one line in its row', async () => {
            const row = marquee.parentElement!.getBoundingClientRect();
            const { width, height } = marquee.getBoundingClientRect();
            const line = parseFloat(getComputedStyle(marquee).lineHeight);
            await expect(width).toBeLessThanOrEqual(row.width + 1);
            await expect(height).toBeLessThan(line * 1.5);
        });

        await step('It moves', () => expectToMove(link));
    },
});
