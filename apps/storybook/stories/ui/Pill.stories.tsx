import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { expect, fn, waitFor } from 'storybook/test';

import Pill, { type PillProps } from '@encore/ui/Pill';
import Text from '@encore/ui/Text';

import preview from '../../.storybook/preview';

/** The filters of a search. A removed filter hands focus to the next one, so the keyboard stays in the list. */
function FilterBar({ removeLabel }: Pick<PillProps, 'removeLabel'>) {
    const [filters, setFilters] = useState([
        { key: 'artist', label: 'Artist', value: 'Lumen Fields' },
        { key: 'genre', label: 'Genre', value: 'Ambient' },
        { key: 'mood', label: 'Mood', value: 'Late night' },
    ]);
    const listRef = useRef<HTMLUListElement>(null);
    const headingRef = useRef<HTMLHeadingElement>(null);

    const remove = (index: number) => {
        flushSync(() =>
            setFilters((list) => list.filter((_, at) => at !== index))
        );
        const buttons = listRef.current?.querySelectorAll('button') ?? [];
        const next = buttons[Math.min(index, buttons.length - 1)];
        (next ?? headingRef.current)?.focus();
    };

    return (
        <section aria-labelledby="filters-heading" className="grid w-80 gap-2">
            <Text
                render={<h2 id="filters-heading" ref={headingRef} />}
                tabIndex={-1}
                className="text-medium font-bold"
            >
                Filters
            </Text>
            <ul ref={listRef} className="flex flex-wrap gap-2">
                {filters.map((filter, index) => (
                    <li key={filter.key}>
                        <Pill
                            label={filter.label}
                            removeLabel={removeLabel}
                            onRemove={() => remove(index)}
                        >
                            {filter.value}
                        </Pill>
                    </li>
                ))}
            </ul>
        </section>
    );
}

const meta = preview.meta({
    component: Pill,
    args: {
        removeLabel: 'Remove',
    },
});

/** The filters of a search, each with a remove button. Focus moves to the next filter, or to the heading after the last. */
export const Filters = meta.story({
    render: (args) => <FilterBar removeLabel={args.removeLabel} />,
    play: async ({ canvas, userEvent, step }) => {
        await step('The remove button names its filter', async () => {
            await expect(
                canvas.getByRole('button', {
                    name: 'Remove Artist Lumen Fields',
                })
            ).toBeVisible();
        });

        await step('A removed filter hands focus to the next one', async () => {
            await userEvent.click(
                canvas.getByRole('button', {
                    name: 'Remove Artist Lumen Fields',
                })
            );
            await expect(canvas.queryByText('Lumen Fields')).toBeNull();
            await expect(
                canvas.getByRole('button', { name: 'Remove Genre Ambient' })
            ).toHaveFocus();
        });

        await step(
            'The last filter hands focus back to the heading',
            async () => {
                await userEvent.keyboard('{Enter}');
                await userEvent.keyboard('{Enter}');
                await expect(canvas.queryByRole('listitem')).toBeNull();
                await expect(
                    canvas.getByRole('heading', { name: 'Filters' })
                ).toHaveFocus();
            }
        );
    },
});

/**
 * A year filter that starts empty and that a person edits in place. Enter or a move away keeps the edit, and Escape puts the year back.
 */
export const EditInPlace = meta.story({
    args: {
        label: 'Year',
        placeholder: 'Any year',
        onValueChange: fn(),
        onRemove: fn(),
    },
    play: async ({ args, canvas, userEvent, step }) => {
        const field = canvas.getByRole('textbox', { name: 'Year' });

        await step('Enter keeps the edit', async () => {
            await expect(field).toHaveAttribute('placeholder', 'Any year');
            await userEvent.type(field, '2021{Enter}');
            await expect(args.onValueChange).toHaveBeenLastCalledWith('2021');
            await expect(field).toHaveFocus();
        });

        await step('Escape puts the value back', async () => {
            await userEvent.clear(field);
            await userEvent.type(field, '1999{Escape}');
            await expect(field).toHaveValue('2021');
            await expect(args.onValueChange).toHaveBeenCalledTimes(1);
        });

        await step(
            'An Enter that picks an IME candidate keeps typing',
            async () => {
                await userEvent.type(field, '年');
                // userEvent can't compose text, so the test sends the confirming Enter that an IME sends.
                const confirm = new KeyboardEvent('keydown', {
                    key: 'Enter',
                    isComposing: true,
                    bubbles: true,
                    cancelable: true,
                });
                field.dispatchEvent(confirm);
                // A cancelled Enter can stop the IME from finishing the text.
                await expect(confirm.defaultPrevented).toBe(false);
                await expect(args.onValueChange).toHaveBeenCalledTimes(1);
            }
        );

        await step('A move away keeps the edit', async () => {
            await userEvent.tab();
            await expect(args.onValueChange).toHaveBeenLastCalledWith('2021年');
            await expect(
                canvas.getByRole('button', { name: 'Remove Year 2021年' })
            ).toHaveFocus();
        });

        await step('The remove button removes the filter', async () => {
            await userEvent.keyboard('{Enter}');
            await waitFor(() => expect(args.onRemove).toHaveBeenCalledOnce());
        });
    },
});
