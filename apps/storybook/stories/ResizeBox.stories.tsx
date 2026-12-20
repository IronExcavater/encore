import { useState, type ComponentProps } from 'react';
import type { StoryContext } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';

import Button from '@encore/ui/Button';
import ResizeBox from '@encore/ui/ResizeBox';
import ScrollArea from '@encore/ui/ScrollArea';
import Text from '@encore/ui/Text';

import preview from '../.storybook/preview';
import { edgesControl, lengthControl } from './controls';
import { Placeholder } from './shared';

const meta = preview.meta({
    title: 'ResizeBox',
    component: ResizeBox,
    // A centred box moves each edge half as far as the pointer, so the box stays at the top left.
    parameters: { layout: 'padded' },
    // The component defaults give every control a value, and an empty aspect ratio means no limit.
    args: {
        defaultValue: { width: 320, height: 200 },
        minSize: {},
        maxSize: {},
        edges: edgesControl.options,
        showGrip: true,
        handleSize: 14,
        handlePlacement: 'overlap',
        scroll: 'none',
        keyStep: 10,
    },
    argTypes: {
        edges: edgesControl,
        handleSize: lengthControl,
        minAspectRatio: { control: { type: 'number', min: 0, step: 0.1 } },
        maxAspectRatio: { control: { type: 'number', min: 0, step: 0.1 } },
        // An action for each pointer move costs about 30 ms, so only the end of a resize logs one.
        onValueCommitted: { action: 'valueCommitted' },
    },
    render: (args) => (
        <ResizeBox {...args}>
            <Placeholder>
                Drag an edge, or Tab to a handle and use the arrow keys
            </Placeholder>
        </ResizeBox>
    ),
});

// Tab moves focus as a keyboard user does, so the test reaches the handle the same way.
async function focusHandle(
    { canvas, userEvent }: Pick<StoryContext, 'canvas' | 'userEvent'>,
    name: string
) {
    const handle = canvas.getByRole('separator', { name });
    for (let tab = 0; tab < 10 && !handle.matches(':focus'); tab++) {
        await userEvent.tab();
    }
    await expect(handle).toHaveFocus();
    return handle;
}

// Browsers round sizes differently, so a size can be up to 1px out.
function expectSize(handle: HTMLElement, width: number, height: number) {
    return waitFor(() => {
        const box = handle.parentElement!.getBoundingClientRect();
        expect(Math.abs(box.width - width)).toBeLessThanOrEqual(1);
        expect(Math.abs(box.height - height)).toBeLessThanOrEqual(1);
    });
}

// A person sees the content whole, so the box must hold each element inside its edges.
function expectInside(
    findElements: () => HTMLElement[],
    handle: HTMLElement,
    axis: 'width' | 'height',
    smallerThan: number
) {
    return waitFor(() => {
        const box = handle.parentElement!.getBoundingClientRect();
        expect(box[axis]).toBeLessThan(smallerThan);
        for (const element of findElements()) {
            const rect = element.getBoundingClientRect();
            expect(rect.left).toBeGreaterThanOrEqual(box.left - 1);
            expect(rect.right).toBeLessThanOrEqual(box.right + 1);
            expect(rect.top).toBeGreaterThanOrEqual(box.top - 1);
            expect(rect.bottom).toBeLessThanOrEqual(box.bottom + 1);
        }
    });
}

export const RightAndBottom = meta.story({
    args: { edges: ['right', 'bottom'] },
    play: async ({ canvas, userEvent, step }) => {
        const right = await focusHandle({ canvas, userEvent }, 'Resize right');

        await step('An arrow key moves the edge one step', async () => {
            await userEvent.keyboard('{ArrowRight}');
            await expectSize(right, 330, 200);
            await expect(right).toHaveAttribute('aria-valuenow', '330');
        });

        await step('Shift moves the edge five steps', async () => {
            await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
            await expectSize(right, 280, 200);
        });

        await step('A key across the edge does nothing', async () => {
            await userEvent.keyboard('{ArrowDown}');
            await expectSize(right, 280, 200);
        });

        await step('The box grows taller as its text wraps', async () => {
            await userEvent.keyboard('{Shift>}{ArrowLeft>8/}{/Shift}');
            await expectInside(
                () => [canvas.getByText(/^Drag an edge/)],
                right,
                'width',
                280
            );
        });
    },
});

export const AllEdges = meta.story({
    play: async ({ canvas, userEvent }) => {
        const corner = canvas.getByRole('separator', {
            name: 'Resize bottom right',
        });
        // userEvent pointers are not real, so Firefox refuses to capture them, but a real drag captures as normal.
        corner.setPointerCapture = () => {};

        await userEvent.pointer([
            {
                keys: '[MouseLeft>]',
                target: corner,
                coords: { screenX: 500, screenY: 500 },
            },
            { target: corner, coords: { screenX: 540, screenY: 530 } },
            { keys: '[/MouseLeft]', target: corner },
        ]);

        await expectSize(corner, 360, 230);
    },
});

export const WithLimits = meta.story({
    args: {
        minSize: { width: 200, height: 120 },
        maxSize: { width: 480, height: 320 },
    },
    play: async ({ canvas, userEvent, step }) => {
        const right = await focusHandle({ canvas, userEvent }, 'Resize right');

        await step('The width stops at its maximum', async () => {
            await userEvent.keyboard('{Shift>}{ArrowRight>4/}{/Shift}');
            await expectSize(right, 480, 200);
            await expect(right).toHaveAttribute('aria-valuemax', '480');
        });

        await step('The width stops at its minimum', async () => {
            await userEvent.keyboard('{Shift>}{ArrowLeft>8/}{/Shift}');
            await expectSize(right, 200, 200);
            await expect(right).toHaveAttribute('aria-valuemin', '200');
        });
    },
});

export const ContentAndParentLimits = meta.story({
    args: { edges: ['right', 'bottom'] },
    // The panel is smaller than the box can grow, so the panel stops the width and the height.
    render: (args) => (
        <div className="h-80 w-100">
            <ResizeBox {...args}>
                <div className="flex items-center justify-center gap-2 bg-raised p-4">
                    <Button>Shuffle</Button>
                    <Button>Play</Button>
                    <Button>Repeat</Button>
                </div>
            </ResizeBox>
        </div>
    ),
    play: async ({ canvas, userEvent, step, args }) => {
        const right = await focusHandle({ canvas, userEvent }, 'Resize right');
        const panel = right.parentElement!.parentElement!;
        const height = args.defaultValue?.height ?? 0;

        await step('The width stops at the panel', async () => {
            await userEvent.keyboard('{Shift>}{ArrowRight>4/}{/Shift}');
            await expectSize(right, panel.clientWidth, height);
        });

        await step('The width stops where the buttons still fit', async () => {
            await userEvent.keyboard('{Shift>}{ArrowLeft>8/}{/Shift}');
            await expectInside(
                () => canvas.getAllByRole('button'),
                right,
                'width',
                panel.clientWidth
            );
        });

        await step('The height stops where the buttons still fit', async () => {
            const bottom = await focusHandle(
                { canvas, userEvent },
                'Resize bottom'
            );
            await userEvent.keyboard('{Shift>}{ArrowUp>8/}{/Shift}');
            await expectInside(
                () => canvas.getAllByRole('button'),
                bottom,
                'height',
                height
            );
        });

        await step('The height stops at the panel', async () => {
            await userEvent.keyboard('{Shift>}{ArrowDown>16/}{/Shift}');
            await waitFor(() => {
                const box = right.parentElement!.getBoundingClientRect();
                expect(
                    Math.abs(box.height - panel.clientHeight)
                ).toBeLessThanOrEqual(1);
            });
        });
    },
});

/** A panel that clips its overflow, like the popup, still stops the box at its bar, while its list scrolls. */
export const ScrollingPanel = meta.story({
    args: { edges: ['right', 'bottom'] },
    render: (args) => (
        <ResizeBox {...args}>
            <div className="flex flex-col overflow-hidden">
                <div className="flex shrink-0 gap-2 border-b border-faint p-2">
                    <Button>Shuffle</Button>
                    <Button>Play</Button>
                    <Button>Repeat</Button>
                </div>
                {/* A 0px basis keeps the list height out of the box's smallest size, so the list scrolls. */}
                <ScrollArea className="grow basis-0" aria-label="Queue">
                    {Array.from({ length: 20 }, (_, index) => (
                        <Text key={index} render={<p />} className="px-2 py-1">
                            Track {index + 1}
                        </Text>
                    ))}
                </ScrollArea>
            </div>
        </ResizeBox>
    ),
    play: async ({ canvas, userEvent, step, args }) => {
        const height = args.defaultValue?.height ?? 0;

        await step('The width stops where the buttons still fit', async () => {
            const right = await focusHandle(
                { canvas, userEvent },
                'Resize right'
            );
            await userEvent.keyboard('{Shift>}{ArrowLeft>8/}{/Shift}');
            await expectInside(
                () => canvas.getAllByRole('button'),
                right,
                'width',
                args.defaultValue?.width ?? 0
            );
        });

        await step('The height shrinks past the list to the bar', async () => {
            const bottom = await focusHandle(
                { canvas, userEvent },
                'Resize bottom'
            );
            await userEvent.keyboard('{Shift>}{ArrowUp>8/}{/Shift}');
            await expectInside(
                () => canvas.getAllByRole('button'),
                bottom,
                'height',
                height / 2
            );
        });
    },
});

/** Lyrics that scroll on both axes let the box shrink past their long lines and their length. */
export const ScrollingLyrics = meta.story({
    args: { edges: ['right', 'bottom'], scroll: 'both' },
    render: (args) => (
        <ResizeBox {...args}>
            <Text className="p-4 whitespace-nowrap">
                {Array.from({ length: 4 }, (_, verse) => (
                    <p key={verse}>
                        Count the seconds that the signal fades, and I keep the
                        radio low and listen for the song you played
                    </p>
                ))}
            </Text>
        </ResizeBox>
    ),
    play: async ({ canvas, userEvent, step }) => {
        await step('The width shrinks past the long lines', async () => {
            const right = await focusHandle(
                { canvas, userEvent },
                'Resize right'
            );
            await userEvent.keyboard('{Shift>}{ArrowLeft>4/}{/Shift}');
            await expectSize(right, 120, 200);
        });

        await step('The height shrinks past the verses', async () => {
            const bottom = await focusHandle(
                { canvas, userEvent },
                'Resize bottom'
            );
            await userEvent.keyboard('{Shift>}{ArrowUp>3/}{/Shift}');
            await expectSize(bottom, 120, 50);
        });

        await step('The last verse scrolls into the box', async () => {
            const box = canvas.getByRole('separator', {
                name: 'Resize bottom',
            }).parentElement!;
            const verse = canvas.getAllByText(/^Count the seconds/).at(-1)!;
            verse.scrollIntoView({ block: 'end', inline: 'start' });
            await waitFor(() => {
                const bottom = box.getBoundingClientRect().bottom;
                expect(
                    verse.getBoundingClientRect().bottom
                ).toBeLessThanOrEqual(bottom + 1);
            });
        });
    },
});

/** A queue taller than the largest size stops the box there, and the queue scrolls in place of holding the box. */
export const QueueAtItsLimit = meta.story({
    args: { edges: ['right', 'bottom'], maxSize: { height: 240 } },
    render: (args) => (
        <ResizeBox {...args}>
            <div className="flex flex-col">
                <Text className="p-2 font-bold">Up next</Text>
                <ScrollArea className="flex-1" aria-label="Queue">
                    {Array.from({ length: 20 }, (_, index) => (
                        <Text key={index} render={<p />} className="px-2 py-1">
                            Track {index + 1}
                        </Text>
                    ))}
                </ScrollArea>
            </div>
        </ResizeBox>
    ),
    play: async ({ canvas, userEvent, step, args }) => {
        const bottom = await focusHandle(
            { canvas, userEvent },
            'Resize bottom'
        );
        const width = args.defaultValue?.width ?? 0;

        await step(
            'The queue holds the box up to its largest height',
            async () => {
                await userEvent.keyboard('{ArrowUp}');
                await expectSize(bottom, width, args.maxSize?.height ?? 0);
            }
        );

        await step(
            'The queue keeps its scroll bar clear of the right handle',
            async () => {
                const queue = canvas.getByRole('region', { name: 'Queue' });
                const right = canvas.getByRole('separator', {
                    name: 'Resize right',
                });
                // The bar shows while the pointer is on the queue, and only then takes the pointer.
                await userEvent.hover(queue);
                const edge = right.getBoundingClientRect();
                // The region is the part that scrolls, and the bar sits beside it in the same scroll area.
                await waitFor(() => {
                    const hit = document.elementFromPoint(
                        edge.left - 6,
                        edge.top + edge.height / 2
                    ) as HTMLElement;
                    expect(queue.parentElement).toContainElement(hit);
                    expect(queue).not.toContainElement(hit);
                });
            }
        );

        await step('The last track scrolls into the box', async () => {
            const track = canvas.getByText('Track 20');
            track.scrollIntoView({ block: 'end' });
            await waitFor(() => {
                const box = bottom.parentElement!.getBoundingClientRect();
                expect(
                    track.getBoundingClientRect().bottom
                ).toBeLessThanOrEqual(box.bottom + 1);
            });
        });
    },
});

export const AspectRatioLimits = meta.story({
    args: { minAspectRatio: 1, maxAspectRatio: 2 },
    play: async ({ canvas, userEvent }) => {
        const bottom = await focusHandle(
            { canvas, userEvent },
            'Resize bottom'
        );

        // The height leads, so the width follows it to keep the ratio at 1 or more.
        await userEvent.keyboard('{Shift>}{ArrowDown>4/}{/Shift}');
        await expectSize(bottom, 400, 400);
    },
});

export const FixedAspectRatio = meta.story({
    args: {
        defaultValue: { width: 320, height: 180 },
        minAspectRatio: 16 / 9,
        maxAspectRatio: 16 / 9,
    },
    play: async ({ canvas, userEvent, step, args }) => {
        const right = await focusHandle({ canvas, userEvent }, 'Resize right');
        const ratio = args.minAspectRatio ?? 1;

        await step('The height follows the width', async () => {
            await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
            await expectSize(right, 370, 370 / ratio);
        });

        // The keys ask for 120 px, but the text stops the box first, and the ratio still holds exactly.
        await step('The ratio holds where the text stops the box', async () => {
            await userEvent.keyboard('{Shift>}{ArrowLeft>5/}{/Shift}');
            await waitFor(() => {
                const box = right.parentElement!.getBoundingClientRect();
                expect(box.width).toBeGreaterThan(120);
                expect(
                    Math.abs(box.width - box.height * ratio)
                ).toBeLessThanOrEqual(1);
            });
            await expectInside(
                () => [canvas.getByText(/^Drag an edge/)],
                right,
                'width',
                370
            );
        });
    },
});

/** Content taller than the ratio allows pushes the box out of its ratio, and the box still grows until the ratio fits. */
export const TallContent = meta.story({
    args: {
        defaultValue: { width: 320, height: 180 },
        minAspectRatio: 16 / 9,
        maxAspectRatio: 16 / 9,
        edges: ['right', 'bottom'],
    },
    render: (args) => (
        <ResizeBox {...args}>
            <div className="grid h-50 place-items-center bg-raised p-4">
                <Text>Cover art</Text>
            </div>
        </ResizeBox>
    ),
    play: async ({ canvas, userEvent, step, args }) => {
        const right = await focusHandle({ canvas, userEvent }, 'Resize right');
        const ratio = args.minAspectRatio ?? 1;

        await step(
            'The width grows while the content holds the height',
            async () => {
                await userEvent.keyboard('{ArrowRight}');
                await waitFor(() => {
                    const box = right.parentElement!.getBoundingClientRect();
                    expect(box.width).toBeGreaterThan(321);
                });
            }
        );

        await step(
            'The ratio holds again once it fits the content',
            async () => {
                await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
                await waitFor(() => {
                    const box = right.parentElement!.getBoundingClientRect();
                    expect(
                        Math.abs(box.width - box.height * ratio)
                    ).toBeLessThanOrEqual(1);
                });
            }
        );
    },
});

// A parent that keeps only widths in steps of 100 px, like a grid of columns.
function SnappingBox(props: ComponentProps<typeof ResizeBox>) {
    const [value, setValue] = useState({ width: 300, height: 200 });

    return (
        <ResizeBox
            {...props}
            value={value}
            onValueCommitted={(next) =>
                setValue({
                    width: Math.round(next.width / 100) * 100,
                    height: next.height,
                })
            }
        >
            <Placeholder>The width snaps to steps of 100 px</Placeholder>
        </ResizeBox>
    );
}

/** A parent that controls the value can turn down a size, and the box keeps the size that the parent keeps. */
export const SnapToSteps = meta.story({
    args: { edges: ['right', 'bottom'] },
    render: (args) => <SnappingBox {...args} />,
    play: async ({ canvas, userEvent, step }) => {
        const right = await focusHandle({ canvas, userEvent }, 'Resize right');

        await step('A small step snaps back to the same width', async () => {
            await userEvent.keyboard('{ArrowRight}');
            await expectSize(right, 300, 200);
        });

        await step('A big step snaps to the next width', async () => {
            await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
            await expectSize(right, 400, 200);
        });
    },
});
