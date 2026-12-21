import { expect, fn } from 'storybook/test';

import NumberField from '@encore/ui/NumberField';

import preview from '../.storybook/preview';

const meta = preview.meta({
    component: NumberField,
    args: {
        label: 'Crossfade in seconds',
        defaultValue: 5,
        min: 0,
        max: 12,
        step: 1,
        size: 'medium',
        disabled: false,
        onValueChange: fn(),
    },
    render: (args) => (
        <div className="w-64">
            <NumberField {...args} />
        </div>
    ),
});

/** The crossfade setting of the player. The arrow keys and the up and down buttons step it, between its limits. */
export const Crossfade = meta.story({
    play: async ({ canvas, userEvent, args, step }) => {
        const field = canvas.getByRole('textbox', {
            name: String(args.label),
        });
        const increase = canvas.getByRole('button', { name: 'Increase' });
        const decrease = canvas.getByRole('button', { name: 'Decrease' });

        await step('The up button sits above the down button', async () => {
            const up = increase.getBoundingClientRect();
            const down = decrease.getBoundingClientRect();
            await expect(up.bottom).toBeLessThanOrEqual(down.top + 1);
            await expect(Math.abs(up.left - down.left)).toBeLessThanOrEqual(1);
        });

        await step('The arrow keys step the value', async () => {
            await userEvent.tab();
            await expect(field).toHaveFocus();
            await userEvent.keyboard('{ArrowUp}');
            await expect(field).toHaveValue('6');
            await userEvent.keyboard('{ArrowDown}{ArrowDown}');
            await expect(field).toHaveValue('4');
            await expect(args.onValueChange).toHaveBeenCalled();
        });

        await step(
            'The buttons step the value and keep focus in the field',
            async () => {
                await userEvent.click(increase);
                await expect(field).toHaveValue('5');
                await userEvent.click(decrease);
                await expect(field).toHaveValue('4');
                await expect(field).toHaveFocus();
            }
        );

        await step('The value stops at its limits', async () => {
            await userEvent.keyboard('{End}');
            await expect(field).toHaveValue(String(args.max));
            await expect(increase).toBeDisabled();
            await userEvent.keyboard('{Home}');
            await expect(field).toHaveValue(String(args.min));
            await expect(decrease).toBeDisabled();
        });
    },
});
