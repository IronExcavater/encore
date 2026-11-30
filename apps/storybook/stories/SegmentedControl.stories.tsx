import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor, within } from 'storybook/test';

import {
    ArrowDownNarrowWide,
    ArrowUpNarrowWide,
    Disc3,
    LayoutGrid,
    List,
} from '@encore/icons';
import SegmentedControl, {
    type SegmentedControlProps,
} from '@encore/ui/SegmentedControl';
import Slider from '@encore/ui/Slider';
import Switch from '@encore/ui/Switch';
import Text from '@encore/ui/Text';

import { TRACKS } from './shared';

// The control switches a real library between a list and a grid, so a person sees what each segment does.
function LibraryView(props: SegmentedControlProps) {
    const [view, setView] = useState('list');
    const [isGridFirst, setGridFirst] = useState(false);
    const isGrid = view === 'grid';
    const options = isGridFirst ? [...props.options].reverse() : props.options;

    return (
        <div className="grid w-80 gap-4">
            <Switch
                label="Grid first"
                checked={isGridFirst}
                onCheckedChange={setGridFirst}
                className="justify-self-start text-small"
            />
            <SegmentedControl
                {...props}
                options={options}
                value={view}
                onValueChange={(next) => {
                    props.onValueChange?.(next);
                    setView(next);
                }}
                className="justify-self-start"
            />
            <ul
                aria-label="Your library"
                className={isGrid ? 'grid grid-cols-2 gap-3' : 'grid gap-2'}
            >
                {TRACKS.map(({ title, artist }) => (
                    <li
                        key={title}
                        className={
                            isGrid ? 'grid gap-1' : 'flex items-center gap-3'
                        }
                    >
                        <div
                            className={`shrink-0 rounded-small bg-overlay ${isGrid ? 'aspect-square' : 'size-10'}`}
                        />
                        <div className="min-w-0">
                            <Text className="block truncate">{title}</Text>
                            <Text className="block text-small text-subdued">
                                {artist}
                            </Text>
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
}

const meta = {
    title: 'SegmentedControl',
    component: SegmentedControl,
    args: {
        'aria-label': 'Library view',
        options: [
            { value: 'list', label: 'List', icon: <List /> },
            { value: 'grid', label: 'Grid', icon: <LayoutGrid /> },
        ],
        disabled: false,
        onValueChange: fn(),
    },
    argTypes: {
        options: { control: false },
    },
    render: (args) => <LibraryView {...args} />,
} satisfies Meta<typeof SegmentedControl>;

export default meta;

type Story = StoryObj<typeof meta>;

// The colour that shows behind an element: the background of the first thing under its centre that isn't part of it.
function paintBehind(element: HTMLElement) {
    const { x, y, width, height } = element.getBoundingClientRect();
    const under = element.ownerDocument
        .elementsFromPoint(x + width / 2, y + height / 2)
        .find((item) => item !== element && !element.contains(item));
    return under ? getComputedStyle(under).backgroundColor : '';
}

/** A click or the keyboard chooses a view, and a press on the chosen view keeps it chosen. */
export const Library: Story = {
    play: async ({ canvas, canvasElement, userEvent, args, step }) => {
        const group = within(
            canvas.getByRole('group', { name: 'Library view' })
        );
        const list = group.getByRole('button', { name: 'List' });
        const grid = group.getByRole('button', { name: 'Grid' });

        await step(
            'The pill starts under the chosen view, with no slide',
            async () => {
                // The pill slides with translate and width. Other controls can fade colours when the theme loads.
                const slides = canvasElement
                    .getAnimations({ subtree: true })
                    .filter((animation) => animation instanceof CSSTransition)
                    .map((transition) => transition.transitionProperty)
                    .filter((name) => name === 'translate' || name === 'width');
                await expect(slides).toEqual([]);
                await expect(paintBehind(list)).toBe('rgb(255, 255, 255)');
            }
        );

        await step('A click chooses the grid', async () => {
            await userEvent.click(grid);
            await expect(grid).toHaveAttribute('aria-pressed', 'true');
            await expect(list).toHaveAttribute('aria-pressed', 'false');
            await expect(args.onValueChange).toHaveBeenLastCalledWith('grid');
        });

        await step('A press on the chosen view keeps it chosen', async () => {
            await userEvent.click(grid);
            await expect(grid).toHaveAttribute('aria-pressed', 'true');
        });

        await step('The arrow keys move, and Enter chooses', async () => {
            await userEvent.keyboard('{ArrowLeft}');
            await expect(list).toHaveFocus();
            await userEvent.keyboard('{Enter}');
            await expect(list).toHaveAttribute('aria-pressed', 'true');
        });

        await step(
            'The pill follows its segment when the order changes',
            async () => {
                await userEvent.click(
                    canvas.getByRole('switch', { name: 'Grid first' })
                );
                // The white pill shows through behind the chosen segment, and the pill takes a moment to slide.
                await waitFor(() =>
                    expect(paintBehind(list)).toBe('rgb(255, 255, 255)')
                );
            }
        );
    },
};

/** Icon segments have no text, so each one takes its name from `aria-label`. */
export const IconOnly: Story = {
    args: {
        'aria-label': 'Sort order',
        options: [
            {
                value: 'ascending',
                icon: <ArrowUpNarrowWide />,
                'aria-label': 'Oldest first',
            },
            {
                value: 'descending',
                icon: <ArrowDownNarrowWide />,
                'aria-label': 'Newest first',
            },
        ],
    },
    render: (args) => <SegmentedControl {...args} />,
    play: async ({ canvas, userEvent }) => {
        const newest = canvas.getByRole('button', { name: 'Newest first' });
        await userEvent.click(newest);
        await expect(newest).toHaveAttribute('aria-pressed', 'true');
        const { width, height } = newest.getBoundingClientRect();
        await expect(Math.abs(width - height)).toBeLessThanOrEqual(1);
    },
};

// The control sits in a panel that a person narrows with a slider, like a side panel.
function NarrowingPanel(props: SegmentedControlProps) {
    const [width, setWidth] = useState(320);

    return (
        <div className="grid w-80 gap-4">
            <Slider
                label="Panel width"
                min={120}
                max={320}
                step={10}
                value={width}
                onValueChange={(next) => setWidth(Number(next))}
            />
            <div
                data-testid="panel"
                className="w-(--panel-width) rounded-medium bg-raised p-2"
                style={{ '--panel-width': `${width}px` }}
            >
                <SegmentedControl {...props} />
            </div>
        </div>
    );
}

/** When the panel is too narrow for the labels, every segment shows only its icon and keeps its label as its name. */
export const NarrowPanel: Story = {
    args: {
        options: [
            { value: 'list', label: 'List', icon: <List /> },
            { value: 'grid', label: 'Grid', icon: <LayoutGrid /> },
            { value: 'albums', label: 'Albums only', icon: <Disc3 /> },
        ],
    },
    render: (args) => <NarrowingPanel {...args} />,
    play: async ({ canvas, userEvent, step }) => {
        const panel = canvas.getByTestId('panel');
        const albums = canvas.getByRole('button', { name: 'Albums only' });
        const isSquare = () => {
            const { width, height } = albums.getBoundingClientRect();
            return Math.abs(width - height) <= 1;
        };

        await step('A wide panel shows every label', async () => {
            await expect(isSquare()).toBe(false);
        });

        await userEvent.tab();
        await userEvent.keyboard('{Home}');

        // The check runs one frame after a resize, and a frame can take a long time in a slow browser.
        await step('A narrow panel shows only the icons', async () => {
            await waitFor(() => expect(isSquare()).toBe(true), {
                timeout: 3000,
            });
            await expect(
                canvas.getByRole('button', { name: 'Albums only' })
            ).toBe(albums);
            await expect(panel.scrollWidth).toBeLessThanOrEqual(
                panel.clientWidth + 1
            );
        });

        await step('The labels come back when the panel grows', async () => {
            await userEvent.keyboard('{End}');
            await waitFor(() => expect(isSquare()).toBe(false), {
                timeout: 3000,
            });
        });
    },
};
