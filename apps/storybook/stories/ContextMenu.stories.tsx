import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';

import { Ellipsis, Heart, ListEnd } from '@encore/icons';
import Button from '@encore/ui/Button';
import ContextMenu, { type ContextMenuProps } from '@encore/ui/ContextMenu';
import Menu from '@encore/ui/Menu';
import MenuRow from '@encore/ui/MenuRow';
import Text from '@encore/ui/Text';

import { TRACKS } from './shared';

type TrackListProps = Omit<ContextMenuProps, 'trigger' | 'children'>;

// Each track row has a context menu and a More button, which share one set of rows.
function TrackRows(props: TrackListProps) {
    const [status, setStatus] = useState('');

    return (
        <div className="grid w-80 gap-1">
            {TRACKS.map((track, index) => {
                const rows = (
                    <>
                        <MenuRow
                            icon={<ListEnd />}
                            onClick={() => setStatus(`Queued ${track.title}`)}
                        >
                            Add to queue
                        </MenuRow>
                        <MenuRow
                            icon={<Heart />}
                            onClick={() => setStatus(`Saved ${track.title}`)}
                        >
                            Save to your library
                        </MenuRow>
                    </>
                );

                return (
                    <ContextMenu
                        key={track.title}
                        {...props}
                        trigger={
                            <div
                                data-testid={`track-${index}`}
                                className="flex items-center gap-3 rounded-medium p-2 hover:bg-raised"
                            >
                                <div className="min-w-0 flex-1">
                                    <Text className="block font-bold">
                                        {track.title}
                                    </Text>
                                    <Text className="block text-small text-subdued">
                                        {track.artist}
                                    </Text>
                                </div>
                                <Menu
                                    trigger={
                                        <Button
                                            variant="tertiary"
                                            icon={<Ellipsis />}
                                            aria-label={`More options for ${track.title}`}
                                        />
                                    }
                                >
                                    {rows}
                                </Menu>
                            </div>
                        }
                    >
                        {rows}
                    </ContextMenu>
                );
            })}
            <Text render={<p />} role="status" className="text-subdued">
                {status}
            </Text>
        </div>
    );
}

const meta = {
    title: 'ContextMenu',
    // Each track row gives its ContextMenu a trigger and rows, so the scene's props type the args.
    args: {
        submenus: 'beside',
        backLabel: 'Back',
        disabled: false,
    },
    argTypes: {
        submenus: {
            control: 'select',
            options: ['auto', 'beside', 'drill-down'],
        },
    },
    render: (args) => <TrackRows {...args} />,
} satisfies Meta<TrackListProps>;

export default meta;

type Story = StoryObj<typeof meta>;

/** A right click on a track opens its actions at the pointer, and the More button on each track opens the same rows. */
export const TrackList: Story = {
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const rightClick = (index: number) =>
            userEvent.pointer({
                keys: '[MouseRight]',
                target: canvas.getByTestId(`track-${index}`),
            });
        const rowNames = () =>
            within(page.getByRole('menu'))
                .getAllByRole('menuitem')
                .map((row) => row.textContent);

        await step('A right click opens the menu on that row', async () => {
            await rightClick(0);
            const menu = await page.findByRole('menu');
            await expect(
                within(menu).getByRole('menuitem', { name: 'Add to queue' })
            ).toBeInTheDocument();
        });

        await step(
            'A right click on another row moves the menu there',
            async () => {
                await rightClick(1);
                await waitFor(() =>
                    expect(page.getAllByRole('menu')).toHaveLength(1)
                );
                await userEvent.click(
                    within(page.getByRole('menu')).getByRole('menuitem', {
                        name: 'Save to your library',
                    })
                );
                await expect(canvas.getByRole('status')).toHaveTextContent(
                    `Saved ${TRACKS[1]?.title}`
                );
            }
        );

        await step('Escape closes it', async () => {
            await rightClick(0);
            await page.findByRole('menu');
            await userEvent.keyboard('{Escape}');
            await waitFor(() =>
                expect(page.queryByRole('menu')).not.toBeInTheDocument()
            );
        });

        await step('The More button opens the same rows', async () => {
            await rightClick(0);
            await page.findByRole('menu');
            const fromRightClick = rowNames();
            await userEvent.keyboard('{Escape}');
            await waitFor(() =>
                expect(page.queryByRole('menu')).not.toBeInTheDocument()
            );
            await userEvent.click(
                canvas.getByRole('button', {
                    name: `More options for ${TRACKS[0]?.title}`,
                })
            );
            await page.findByRole('menu');
            await expect(rowNames()).toEqual(fromRightClick);
        });
    },
};
