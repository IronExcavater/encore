import { expect } from 'storybook/test';

import Spinner from '@encore/ui/Spinner';
import Text from '@encore/ui/Text';

import preview from '../../.storybook/preview';

const meta = preview.meta({
    title: 'Spinner',
    component: Spinner,
    // The component defaults give every control a value.
    args: { size: '1em', label: 'Loading' },
    // The size takes any CSS length, like 1em, so the control is text and every story gives a string.
    argTypes: { size: { control: 'text' } },
});

/** By default the spinner takes the size and colour of the text around it. */
export const InText = meta.story({
    render: (args) => (
        <Text render={<p />} className="flex items-center gap-2 text-subdued">
            <Spinner {...args} />
            Loading your library
        </Text>
    ),
    play: async ({ canvas, args }) => {
        await expect(canvas.getByRole('status')).toHaveAccessibleName(
            String(args.label)
        );
    },
});

/** A whole panel can wait on one large spinner, like the lyrics while they load. */
export const Panel = meta.story({
    args: { size: '48px', label: 'Loading lyrics', className: 'text-accent' },
    render: (args) => (
        <div className="grid h-48 w-72 place-items-center rounded-medium bg-raised">
            <div className="grid justify-items-center gap-3">
                <Spinner {...args} />
                <Text className="text-small text-subdued">
                    Finding the lyrics for Paper Satellites
                </Text>
            </div>
        </div>
    ),
    play: async ({ canvas, args }) => {
        const spinner = canvas.getByRole('status', {
            name: String(args.label),
        });
        await expect(spinner.getBoundingClientRect().width).toBe(48);
    },
});
