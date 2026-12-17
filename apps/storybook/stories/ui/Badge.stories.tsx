import { expect, within } from 'storybook/test';

import { Bell } from '@encore/icons';
import Badge from '@encore/ui/Badge';
import Button from '@encore/ui/Button';
import Text from '@encore/ui/Text';

import preview from '../../.storybook/preview';

const meta = preview.meta({
    title: 'Badge',
    component: Badge,
    args: {
        count: 3,
        tone: 'accent',
        size: 'medium',
    },
    // A badge marks something, so each story puts it next to the thing it marks.
    render: (args) => (
        <div className="flex items-center gap-2">
            <Text className="font-bold">New episodes</Text>
            <Badge {...args} />
        </div>
    ),
});

/** A count past the maximum shows the maximum and a plus, so the badge keeps its size. */
export const Count = meta.story({
    args: { count: 120, max: 99 },
    play: async ({ canvas, args }) => {
        await expect(canvas.getByText(`${args.max}+`)).toBeVisible();
    },
});

/** On a button, the badge sits on the top-right corner, and the button's name says the count too. */
export const OnButton = meta.story({
    args: { size: 'small' },
    render: (args) => (
        <Button
            variant="tertiary"
            icon={<Bell />}
            aria-label={`Notifications, ${args.count} new`}
            badge={<Badge {...args} />}
        />
    ),
    play: async ({ canvas, args }) => {
        const button = canvas.getByRole('button', { name: /Notifications/ });
        const badge = within(button).getByText(String(args.count));
        // The badge overlaps the corner, so its top is above the button.
        await expect(badge.getBoundingClientRect().top).toBeLessThan(
            button.getBoundingClientRect().top
        );
    },
});

// A label or a dot takes the place of the count of meta.
export const Label = meta.story({
    args: { count: undefined, children: 'New' },
    play: async ({ canvas }) => {
        await expect(canvas.getByText('New')).toBeVisible();
    },
});

/** A dot has no text, so it takes its name from `aria-label`. */
export const Dot = meta.story({
    args: { count: undefined, dot: true, 'aria-label': 'Unplayed' },
    play: async ({ canvas }) => {
        const dot = canvas.getByRole('img', { name: 'Unplayed' });
        const { width, height } = dot.getBoundingClientRect();
        await expect(width).toBe(height);
    },
});
