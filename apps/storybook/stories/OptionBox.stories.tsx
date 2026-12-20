import { expect, fn, waitFor, within } from 'storybook/test';

import OptionBox from '@encore/ui/OptionBox';

import preview from '../.storybook/preview';

const meta = preview.meta({
    component: OptionBox,
    args: {
        className: 'w-60',
        onValueChange: fn(),
    },
});

/** The sort order of a library. A click or the keys choose another order, and Escape closes the list with no change. */
export const SortLibrary = meta.story({
    args: {
        label: 'Sort by',
        defaultValue: 'recent',
        options: [
            { value: 'recent', label: 'Recently added' },
            { value: 'alphabetical', label: 'Alphabetical' },
            { value: 'creator', label: 'Creator' },
        ],
    },
    play: async ({ args, canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const box = canvas.getByRole('combobox', { name: /Sort by/ });

        await step('The box shows the chosen option', async () => {
            await expect(box).toHaveTextContent('Recently added');
        });

        await step('A click chooses another option', async () => {
            await userEvent.click(box);
            await userEvent.click(
                await page.findByRole('option', { name: 'Alphabetical' })
            );
            await expect(args.onValueChange).toHaveBeenLastCalledWith(
                'alphabetical'
            );
            await expect(box).toHaveTextContent('Alphabetical');
            await waitFor(() => expect(page.queryByRole('listbox')).toBeNull());
        });

        await step('The keys choose an option', async () => {
            box.focus();
            await userEvent.keyboard('{ArrowDown}');
            await waitFor(() =>
                expect(
                    page.getByRole('option', { name: 'Alphabetical' })
                ).toHaveFocus()
            );
            await userEvent.keyboard('{ArrowDown}{Enter}');
            await expect(args.onValueChange).toHaveBeenLastCalledWith(
                'creator'
            );
            await waitFor(() => expect(box).toHaveFocus());
            await expect(box).toHaveTextContent('Creator');
        });

        await step('Escape closes the list with no change', async () => {
            await userEvent.keyboard('{ArrowDown}');
            await page.findByRole('listbox');
            await userEvent.keyboard('{Escape}');
            await waitFor(() => expect(page.queryByRole('listbox')).toBeNull());
            await expect(box).toHaveFocus();
            await expect(args.onValueChange).toHaveBeenCalledTimes(2);
        });

        await step(
            'With the list open, the page still takes the pointer',
            async () => {
                await userEvent.click(box);
                await page.findByRole('listbox');
                const label = canvas.getByText(String(args.label));
                // A test click can pass a cover that a person's click hits, so the test reads what is under the pointer.
                const area = label.getBoundingClientRect();
                const hit = document.elementFromPoint(
                    area.x + area.width / 2,
                    area.y + area.height / 2
                );
                await expect(hit !== null && label.contains(hit)).toBe(true);
                await userEvent.keyboard('{Escape}');
                await waitFor(() =>
                    expect(page.queryByRole('listbox')).toBeNull()
                );
            }
        );
    },
});

/** A setting with no choice yet, and an option that the account can't have. */
export const AudioQuality = meta.story({
    args: {
        label: 'Audio quality',
        placeholder: 'Choose a quality',
        name: 'quality',
        options: [
            { value: 'low', label: 'Low' },
            { value: 'normal', label: 'Normal' },
            { value: 'high', label: 'High' },
            { value: 'lossless', label: 'Lossless', disabled: true },
        ],
    },
    play: async ({ args, canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const box = canvas.getByRole('combobox', { name: /Audio quality/ });

        await step('The box shows the placeholder', async () => {
            await expect(box).toHaveTextContent(String(args.placeholder));
        });

        await step(
            'An option that the account can’t have stays out of reach',
            async () => {
                await userEvent.click(box);
                const lossless = await page.findByRole('option', {
                    name: 'Lossless',
                });
                await expect(lossless).toHaveAttribute('aria-disabled', 'true');
                await userEvent.click(lossless);
                await expect(args.onValueChange).not.toHaveBeenCalled();
            }
        );

        await step('Another option is chosen', async () => {
            await userEvent.click(page.getByRole('option', { name: 'High' }));
            await expect(args.onValueChange).toHaveBeenLastCalledWith('high');
            await expect(box).toHaveTextContent('High');
            await waitFor(() => expect(page.queryByRole('listbox')).toBeNull());
        });
    },
});
