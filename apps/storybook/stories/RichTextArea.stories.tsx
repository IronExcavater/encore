import { expect, fn, waitFor, within } from 'storybook/test';

import RichTextArea from '@encore/ui/RichTextArea';

import preview from '../.storybook/preview';

const meta = preview.meta({
    component: RichTextArea,
    args: {
        label: 'Notes',
        variant: 'boxed',
        labelPlacement: 'above',
        readOnly: false,
        disabled: false,
    },
    argTypes: {
        label: { control: 'text' },
        variant: { control: 'inline-radio', options: ['boxed', 'bare'] },
        labelPlacement: {
            control: 'inline-radio',
            options: ['above', 'floating'],
        },
        value: { control: false },
        defaultValue: { control: false },
    },
    render: (args) => (
        <div className="w-96">
            <RichTextArea {...args} />
        </div>
    ),
});

/** A person formats notes on a song as they type, with markdown or the keys, and the app gets markdown back. */
export const SongNotes = meta.story({
    args: {
        format: 'markdown',
        placeholder: 'What do you hear in this song?',
        onValueChange: fn(),
    },
    play: async ({ canvas, userEvent, args, step }) => {
        // The editor loads as its own chunk, which can take long on a busy machine.
        const notes = await canvas.findByRole(
            'textbox',
            { name: 'Notes' },
            { timeout: 10000 }
        );
        await waitFor(() =>
            expect(notes).toHaveAttribute('contenteditable', 'true')
        );

        await step('The empty area names its hint', async () => {
            await expect(notes).toHaveAttribute(
                'aria-placeholder',
                String(args.placeholder)
            );
        });

        await step('Markdown as it is typed formats the text', async () => {
            await userEvent.click(notes);
            await userEvent.keyboard('**Chorus** ');
            await waitFor(() =>
                expect(within(notes).getByText('Chorus').tagName).toBe('STRONG')
            );
            await expect(args.onValueChange).toHaveBeenLastCalledWith(
                expect.stringContaining('**Chorus**')
            );
        });

        await step('A key formats the next words', async () => {
            await userEvent.keyboard('{Control>}i{/Control}twice');
            await waitFor(() =>
                expect(within(notes).getByText('twice').tagName).toBe('EM')
            );
            await expect(args.onValueChange).toHaveBeenLastCalledWith(
                expect.stringContaining('*twice*')
            );
        });
    },
});

/** Shared notes show their headings, lists and links as they read, and stay focusable for copying. */
export const SharedNotes = meta.story({
    args: {
        format: 'markdown',
        readOnly: true,
        defaultValue:
            '## The bridge\n\n- The key changes\n- The drums drop out\n\nMore in [the liner notes](https://example.com/liner-notes).',
    },
    play: async ({ canvas, userEvent, step }) => {
        const notes = await canvas.findByRole(
            'textbox',
            { name: 'Notes' },
            { timeout: 10000 }
        );

        await step('The notes show their formatting', async () => {
            await waitFor(() =>
                expect(
                    within(notes).getByRole('heading', { name: 'The bridge' })
                ).toBeVisible()
            );
            await expect(within(notes).getAllByRole('listitem')).toHaveLength(
                2
            );
            await expect(
                within(notes).getByRole('link', { name: 'the liner notes' })
            ).toBeVisible();
        });

        await step('Tab reaches the read-only notes', async () => {
            await expect(notes).toHaveAttribute('aria-readonly', 'true');
            await userEvent.tab();
            await expect(notes).toHaveFocus();
        });
    },
});
