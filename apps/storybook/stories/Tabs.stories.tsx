import { expect, fn, waitFor } from 'storybook/test';

import { ListMusic, MicVocal, Users } from '@encore/icons';
import Tabs from '@encore/ui/Tabs';
import Text from '@encore/ui/Text';

import preview from '../.storybook/preview';

const meta = preview.meta({
    component: Tabs,
    args: {
        'aria-label': 'Now playing',
        defaultValue: 'lyrics',
        size: 'medium',
        onValueChange: fn(),
        tabs: [
            {
                value: 'lyrics',
                label: 'Lyrics',
                icon: <MicVocal />,
                content: <Text>The tide comes in, and the lights go low.</Text>,
            },
            {
                value: 'queue',
                label: 'Queue',
                icon: <ListMusic />,
                content: <Text>Next: Glass Harbour, by Lumen Fields.</Text>,
            },
            {
                value: 'credits',
                label: 'Credits',
                icon: <Users />,
                content: <Text>Written by Marlow Kite.</Text>,
            },
        ],
    },
    argTypes: { tabs: { control: false } },
    render: (args) => (
        <div className="w-80">
            <Tabs {...args} />
        </div>
    ),
});

/** The views of the playing track. A click or the arrow keys change the view, and only its panel shows. */
export const NowPlaying = meta.story({
    play: async ({ canvas, userEvent, args, step }) => {
        const tab = (name: string) => canvas.getByRole('tab', { name });
        // The panel that closes stays in the page until it fades out.
        const showsPanel = (name: string) =>
            waitFor(() =>
                expect(canvas.getByRole('tabpanel')).toHaveAccessibleName(name)
            );

        await step(
            'The first view shows, and its tab is selected',
            async () => {
                await expect(tab('Lyrics')).toHaveAttribute(
                    'aria-selected',
                    'true'
                );
                await showsPanel('Lyrics');
                await expect(
                    canvas.getByText(
                        'The tide comes in, and the lights go low.'
                    )
                ).toBeVisible();
            }
        );

        await step('A click on a tab shows its panel', async () => {
            await userEvent.click(tab('Credits'));
            await expect(tab('Credits')).toHaveAttribute(
                'aria-selected',
                'true'
            );
            await showsPanel('Credits');
            await expect(args.onValueChange).toHaveBeenLastCalledWith(
                'credits',
                expect.anything()
            );
        });

        await step(
            'The arrow keys move between tabs and show each one',
            async () => {
                await expect(tab('Credits')).toHaveFocus();
                await userEvent.keyboard('{ArrowRight}');
                await expect(tab('Lyrics')).toHaveFocus();
                await expect(tab('Lyrics')).toHaveAttribute(
                    'aria-selected',
                    'true'
                );
                await userEvent.keyboard('{ArrowLeft}');
                await expect(tab('Credits')).toHaveFocus();
                await showsPanel('Credits');
            }
        );

        await step('Tab moves from the tab list into the panel', async () => {
            await userEvent.tab();
            await expect(
                canvas.getByRole('tabpanel', { name: 'Credits' })
            ).toHaveFocus();
        });
    },
});
