import { useState } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

import ColourPicker, { type ColourPickerProps } from '@encore/ui/ColourPicker';
import Text from '@encore/ui/Text';

import preview from '../.storybook/preview';

// The line that plays takes the colour as a person picks it, so the parent controls the picker.
function LyricsColour(args: ColourPickerProps) {
    const [colour, setColour] = useState(args.defaultValue ?? '#7C5CFF');
    const change = (next: string) => {
        setColour(next);
        args.onValueChange?.(next);
    };
    return (
        <div className="grid w-80 gap-3 rounded-medium bg-raised p-4">
            <div className="flex items-center justify-between gap-3">
                <Text className="font-bold">Lyrics</Text>
                <ColourPicker {...args} value={colour} onValueChange={change} />
            </div>
            <div className="grid gap-1.5">
                <Text render={<p />} className="text-large font-bold">
                    Paper boats in the harbour
                </Text>
                {/* A picked colour can have any contrast, so it marks the line and never colours its text. */}
                <div
                    aria-hidden
                    className="h-1.5 rounded-full"
                    style={{ backgroundColor: colour }}
                />
            </div>
        </div>
    );
}

const meta = preview.meta({
    component: ColourPicker,
    args: {
        label: 'Lyrics colour',
        defaultValue: '#7C5CFF',
        alpha: false,
        onValueChange: fn(),
    },
    render: (args) => <LyricsColour {...args} />,
});

/**
 * The colour of the lyrics. Each part of the picker works with the keyboard: the area with the arrow keys, the hue
 * slider, and a hex that a person types.
 */
export const LyricsText = meta.story({
    play: async ({ canvas, canvasElement, userEvent, args, step }) => {
        // The picker is in a portal outside the canvas.
        const page = within(canvasElement.ownerDocument.body);
        const trigger = canvas.getByRole('button', { name: /Lyrics colour/ });
        // The font sets the size of the hex, so the first width waits for the font to load.
        await canvasElement.ownerDocument.fonts.ready;
        const width = trigger.getBoundingClientRect().width;
        // Safari doesn't focus a button on a click, so the keyboard opens it and focus can go back.
        trigger.focus();
        await userEvent.keyboard('{Enter}');
        const area = await page.findByRole('slider', {
            name: 'Saturation and brightness',
        });

        await step('Focus moves to the area when it opens', async () => {
            await waitFor(() => expect(area).toHaveFocus());
        });

        await step(
            'The arrow keys change saturation and brightness',
            async () => {
                await userEvent.keyboard(
                    '{Shift>}{ArrowLeft}{/Shift}{ArrowDown}'
                );
                await expect(area).toHaveAttribute(
                    'aria-valuetext',
                    'Saturation 54%, brightness 99%'
                );
                await expect(args.onValueChange).toHaveBeenCalled();
            }
        );

        await step('A click in the area moves the thumb there', async () => {
            // The popup scales in as it opens, so the area has its size only when every animation ends.
            await Promise.all(
                canvasElement.ownerDocument
                    .getAnimations()
                    .map((animation) => animation.finished)
            );
            const box = area.parentElement!.getBoundingClientRect();
            // Firefox refuses pointer capture for a pointer from userEvent.
            area.parentElement!.setPointerCapture = () => {};
            await userEvent.pointer({
                keys: '[MouseLeft]',
                target: area.parentElement!,
                coords: { clientX: box.left, clientY: box.top },
            });
            // WebKit rounds the click to a whole pixel, so the thumb can land 1px in from the corner.
            await expect(area).toHaveAttribute(
                'aria-valuetext',
                expect.stringMatching(
                    /^Saturation [01]%, brightness (100|99)%$/
                )
            );
            await expect(area).toHaveFocus();
        });

        await step('The hex shows in the font of the trigger', async () => {
            const field = page.getByRole('textbox', { name: 'Hex' });
            const label = within(trigger).getByText(/^#/);
            await expect(getComputedStyle(field).fontFamily).toBe(
                getComputedStyle(label).fontFamily
            );
        });

        await step('A typed hex sets the colour', async () => {
            const field = page.getByRole('textbox', { name: 'Hex' });
            await userEvent.clear(field);
            await userEvent.type(field, '#1e90ff{Enter}');
            await expect(field).toHaveValue('#1E90FF');
            await expect(
                page.getByRole('slider', { name: 'Hue' })
            ).toHaveAttribute('aria-valuenow', '210');
            await expect(args.onValueChange).toHaveBeenLastCalledWith(
                '#1E90FF'
            );
        });

        await step("A hex that it can't read goes back", async () => {
            const field = page.getByRole('textbox', { name: 'Hex' });
            await userEvent.clear(field);
            await userEvent.type(field, 'blue');
            // The field is the last in the popup, so Shift+Tab leaves it and keeps the popup open.
            await userEvent.tab({ shift: true });
            await expect(field).toHaveValue('#1E90FF');
        });

        await step(
            'A click in the area keeps a hex that was not set yet',
            async () => {
                const field = page.getByRole('textbox', { name: 'Hex' });
                await userEvent.clear(field);
                await userEvent.type(field, '#00ff00');
                const box = area.parentElement!.getBoundingClientRect();
                await userEvent.pointer({
                    keys: '[MouseLeft]',
                    target: area.parentElement!,
                    coords: { clientX: box.right, clientY: box.top },
                });
                await expect(field).toHaveValue('#00FF00');
                await expect(args.onValueChange).toHaveBeenLastCalledWith(
                    '#00FF00'
                );
            }
        );

        await step('Escape closes it and focus goes back', async () => {
            await userEvent.keyboard('{Escape}');
            await waitFor(() => expect(trigger).toHaveFocus());
            await expect(trigger).toHaveAccessibleName(
                'Lyrics colour, #00FF00'
            );
        });

        await step('The trigger keeps its width for a new hex', async () => {
            const change = trigger.getBoundingClientRect().width - width;
            await expect(Math.abs(change)).toBeLessThanOrEqual(1);
        });
    },
});

/** The highlight behind the line that plays, which can be see-through, so it has an opacity slider. */
export const Highlight = meta.story({
    args: { label: 'Highlight', alpha: true, defaultValue: '#7C5CFF80' },
    play: async ({ canvas, canvasElement, userEvent, args, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        await userEvent.click(
            canvas.getByRole('button', { name: /Highlight/ })
        );
        const opacity = await page.findByRole('slider', { name: 'Opacity' });
        await expect(opacity).toHaveAttribute('aria-valuenow', '50');

        await step('Each thumb shows the colour that it sets', async () => {
            const area = page.getByRole('slider', {
                name: 'Saturation and brightness',
            });
            await expect(getComputedStyle(area).backgroundColor).toBe(
                'rgb(124, 92, 255)'
            );
            // The input is the slider for assistive technology, and its thumb is the part that a person sees.
            const hue = page
                .getByRole('slider', { name: 'Hue' })
                .closest('[data-part="thumb"]');
            await expect(getComputedStyle(hue!).backgroundColor).toBe(
                'rgb(50, 0, 255)'
            );
            const alpha = opacity.closest('[data-part="thumb"]');
            await expect(getComputedStyle(alpha!).backgroundImage).toContain(
                'rgba(124, 92, 255, 0.5'
            );
        });

        opacity.focus();
        await userEvent.keyboard('{ArrowRight}');
        await expect(args.onValueChange).toHaveBeenLastCalledWith('#7C5CFF82');
    },
});
