import { useState, type ComponentProps } from 'react';
import { expect, waitFor } from 'storybook/test';

import { Search } from '@encore/icons';
import Field from '@encore/ui/Field';
import Slider from '@encore/ui/Slider';
import TextField from '@encore/ui/TextField';

import preview from '../.storybook/preview';
import { findScroller } from './shared';

const meta = preview.meta({
    title: 'TextField',
    component: TextField,
    args: {
        label: 'Display name',
        placeholder: 'Sam',
        variant: 'boxed',
        labelPlacement: 'above',
        size: 'medium',
        disabled: false,
        readOnly: false,
    },
    argTypes: {
        label: { control: 'text' },
        variant: { control: 'inline-radio', options: ['boxed', 'bare'] },
        labelPlacement: {
            control: 'inline-radio',
            options: ['above', 'floating'],
        },
        size: {
            control: 'inline-radio',
            options: ['small', 'medium', 'large'],
        },
        start: { control: false },
        end: { control: false },
    },
    render: (args) => (
        <div className="w-80">
            <TextField {...args} />
        </div>
    ),
});

/** TextField.Clear shows while there is a value. It empties the field and keeps the focus there. */
export const SearchLyrics = meta.story({
    args: {
        label: undefined,
        'aria-label': 'Search lyrics',
        placeholder: 'Search lyrics',
        type: 'search',
        start: <Search aria-hidden />,
        end: <TextField.Clear label="Clear the search" />,
    },
    play: async ({ canvas, userEvent, step }) => {
        const search = canvas.getByRole('searchbox', { name: 'Search lyrics' });

        await step('A value brings the clear button', async () => {
            await expect(
                canvas.queryByRole('button', { name: 'Clear the search' })
            ).not.toBeInTheDocument();
            await userEvent.type(search, 'dancing');
            await expect(
                canvas.getByRole('button', { name: 'Clear the search' })
            ).toBeVisible();
        });

        await step(
            'The clear button empties the field and keeps the focus',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Clear the search' })
                );
                await expect(search).toHaveValue('');
                await expect(search).toHaveFocus();
                await expect(
                    canvas.queryByRole('button', { name: 'Clear the search' })
                ).not.toBeInTheDocument();
            }
        );
    },
});

/** TextField.Reveal shows the password as text, and its name stays the same while `aria-pressed` gives the state. */
export const Password = meta.story({
    args: {
        label: 'Password',
        placeholder: undefined,
        type: 'password',
        autoComplete: 'new-password',
        end: <TextField.Reveal />,
    },
    play: async ({ canvas, userEvent }) => {
        const password = canvas.getByLabelText('Password');
        await userEvent.type(password, 'harbour lights');
        await expect(password).toHaveAttribute('type', 'password');

        const reveal = canvas.getByRole('button', { name: 'Show password' });
        await userEvent.click(reveal);
        await expect(password).toHaveAttribute('type', 'text');
        await expect(reveal).toHaveAttribute('aria-pressed', 'true');
        await expect(password).toHaveFocus();
    },
});

/** TextField.Count counts the characters out of the field's `maxLength`. */
export const Caption = meta.story({
    args: {
        label: 'Caption',
        placeholder: undefined,
        maxLength: 40,
        defaultValue: 'Live at the harbour',
        end: <TextField.Count />,
    },
    play: async ({ canvas, userEvent }) => {
        await expect(canvas.getByText('19/40')).toBeVisible();
        await userEvent.type(
            canvas.getByRole('textbox', { name: 'Caption' }),
            '!'
        );
        await expect(canvas.getByText('20/40')).toBeVisible();
    },
});

/** A press on the text of a slot puts the caret in the field, because the slot is part of the box. */
export const FadeOut = meta.story({
    args: {
        label: 'Fade out',
        placeholder: undefined,
        inputMode: 'numeric',
        defaultValue: '30',
        end: 'seconds',
    },
    play: async ({ canvas, userEvent }) => {
        await userEvent.click(canvas.getByText('seconds'));
        await expect(
            canvas.getByRole('textbox', { name: 'Fade out' })
        ).toHaveFocus();
    },
});

/** The label sits in the box and moves up for focus or a value. A press on it reaches the field under it. */
export const FloatingLabel = meta.story({
    args: {
        labelPlacement: 'floating',
        placeholder: undefined,
        autoComplete: 'nickname',
    },
    play: async ({ canvas, userEvent, args }) => {
        const label = canvas.getByText(String(args.label));
        const resting = label.getBoundingClientRect().top;
        await userEvent.tab();
        await expect(
            canvas.getByRole('textbox', { name: String(args.label) })
        ).toHaveFocus();
        await waitFor(() =>
            expect(label.getBoundingClientRect().top).toBeLessThan(resting - 4)
        );
    },
});

/** A text area grows with its lines up to `maxRows`, and then it scrolls. */
export const Notes = meta.story({
    args: {
        label: 'Notes',
        labelPlacement: 'floating',
        placeholder: 'What this version changes',
        multiline: true,
        rows: 2,
        maxRows: 5,
    },
    play: async ({ canvas, userEvent, step }) => {
        const notes = canvas.getByRole('textbox', { name: 'Notes' });
        const empty = notes.getBoundingClientRect().height;

        await step('More lines make it taller', async () => {
            await userEvent.type(
                notes,
                'Verse one{Enter}Chorus{Enter}Verse two'
            );
            await waitFor(() =>
                expect(notes.getBoundingClientRect().height).toBeGreaterThan(
                    empty + 1
                )
            );
        });

        await step(
            'Past the most lines, the lines scroll under the library bar',
            async () => {
                await userEvent.type(
                    notes,
                    '{Enter}Bridge{Enter}Chorus{Enter}Outro'
                );
                const scroller = findScroller(notes);
                // A ScrollArea hides the browser's bar, so its viewport has no bar width.
                await expect(getComputedStyle(scroller).scrollbarWidth).toBe(
                    'none'
                );
                await waitFor(() =>
                    expect(scroller.scrollHeight).toBeGreaterThan(
                        scroller.clientHeight
                    )
                );
            }
        );

        await step(
            'The label stays above the lines while they scroll',
            async () => {
                const label = canvas.getByText('Notes');
                const scroller = findScroller(notes);
                for (const top of [scroller.scrollHeight, 0]) {
                    scroller.scrollTop = top;
                    await waitFor(() =>
                        expect(
                            label.getBoundingClientRect().bottom
                        ).toBeLessThanOrEqual(
                            scroller.getBoundingClientRect().top + 1
                        )
                    );
                }
            }
        );
    },
});

/** Synced lyrics keep one timed line on each line, so `wrap="off"` lets a long line scroll sideways under the library bar. */
export const SyncedLyrics = meta.story({
    args: {
        label: 'Synced lyrics',
        multiline: true,
        wrap: 'off',
        rows: 3,
        maxRows: 4,
        defaultValue:
            '[00:12.40] Paper satellites over the harbour lights, turning slow above the water all night long\n[00:18.05] Static on the radio\n[00:23.90] We wait for the signal',
    },
    play: async ({ canvas, step }) => {
        const lyrics = canvas.getByRole('textbox', { name: 'Synced lyrics' });

        await step('A long line scrolls sideways', async () => {
            const scroller = findScroller(lyrics);
            // A ScrollArea hides the browser's bar, so its viewport has no bar width.
            await expect(getComputedStyle(scroller).scrollbarWidth).toBe(
                'none'
            );
            await waitFor(() =>
                expect(scroller.scrollWidth).toBeGreaterThan(
                    scroller.clientWidth + 1
                )
            );
            scroller.scrollLeft = scroller.scrollWidth;
            await waitFor(() => expect(scroller.scrollLeft).toBeGreaterThan(0));
        });

        await step(
            'The lines scroll through the padding to the border',
            async () => {
                const scroller = findScroller(lyrics);
                // The box is the nearest element around the lines that draws a border.
                let box = scroller.parentElement;
                while (box && getComputedStyle(box).borderTopWidth === '0px') {
                    box = box.parentElement;
                }
                const edges = scroller.getBoundingClientRect();
                const border = box?.getBoundingClientRect();
                await expect(edges.top).toBeCloseTo((border?.top ?? 0) + 1, 0);
                await expect(edges.bottom).toBeCloseTo(
                    (border?.bottom ?? 0) - 1,
                    0
                );
                await expect(edges.left).toBeCloseTo(
                    (border?.left ?? 0) + 1,
                    0
                );
                await expect(edges.right).toBeCloseTo(
                    (border?.right ?? 0) - 1,
                    0
                );
            }
        );
    },
});

/** A read-only field still takes focus, so a person can select and copy its value, but it shows no sign of editing. */
export const ShareLink = meta.story({
    args: {
        label: 'Share link',
        placeholder: undefined,
        readOnly: true,
        defaultValue: 'https://open.spotify.com/playlist/late-night-drives',
    },
    play: async ({ canvas, userEvent, step, args }) => {
        const link = canvas.getByRole('textbox', { name: String(args.label) });
        // The box around the value has no role, so the steps reach it from the field.
        const box = link.closest('div');

        await step(
            'It still takes focus, so a person can copy the value',
            async () => {
                await userEvent.tab();
                await expect(link).toHaveFocus();
            }
        );

        await step('It shows no caret and no text cursor', async () => {
            await expect(getComputedStyle(link).caretColor).toBe(
                'rgba(0, 0, 0, 0)'
            );
            await expect(box && getComputedStyle(box).cursor).toBe('default');
        });
    },
});

/** A bare field can float its label too: it rests on the line of the value, and moves above it for focus or a value. */
export const PlaylistTitle = meta.story({
    args: {
        label: 'Playlist name',
        placeholder: undefined,
        variant: 'bare',
        labelPlacement: 'floating',
        className: 'text-x-large',
    },
    play: async ({ canvas, userEvent, step, args }) => {
        const title = canvas.getByRole<HTMLInputElement>('textbox', {
            name: String(args.label),
        });
        // The field's own label element, not the text inside it, so its widths count.
        const label = title.labels?.[0];
        await expect(label).toBeInstanceOf(HTMLLabelElement);
        if (!label) return;
        const resting = label.getBoundingClientRect();
        const middle = (rect: DOMRect) => rect.top + rect.height / 2;

        await step('The label rests on the line of the value', async () => {
            await expect(
                Math.abs(
                    middle(resting) - middle(title.getBoundingClientRect())
                )
            ).toBeLessThanOrEqual(2);
        });

        await step('The label is never cut off', async () => {
            await expect(label.scrollWidth).toBeLessThanOrEqual(
                label.clientWidth + 1
            );
        });

        await step('Focus floats the label above the text', async () => {
            await userEvent.tab();
            await waitFor(() => {
                const floated = label.getBoundingClientRect();
                expect(floated.bottom).toBeLessThanOrEqual(
                    title.getBoundingClientRect().top + 1
                );
                expect(floated.height).toBeLessThan(resting.height);
            });
        });

        await step('A value keeps it there', async () => {
            await userEvent.type(title, 'Late night drives');
            await userEvent.tab();
            await waitFor(() =>
                expect(
                    label.getBoundingClientRect().bottom
                ).toBeLessThanOrEqual(title.getBoundingClientRect().top + 1)
            );
        });
    },
});

/**
 * A bare field takes the typography around it, like the name of a playlist. It has no line under it: hover shows a
 * faint border around the text, focus shows the focus ring there, and an error turns the border red.
 */
export const PlaylistName = meta.story({
    args: {
        label: undefined,
        'aria-label': 'Playlist name',
        placeholder: 'Name the playlist',
        variant: 'bare',
        defaultValue: 'Late night drives',
        required: true,
        className: 'text-x-large',
    },
    render: (args) => (
        <Field className="w-80">
            <TextField {...args} />
        </Field>
    ),
    play: async ({ canvas, userEvent, step }) => {
        const name = canvas.getByRole('textbox', { name: 'Playlist name' });
        // The box and the value have no role, so the steps find them around the text.
        const box = name.closest<HTMLElement>('[data-part="box"]')!;
        const value = name.closest<HTMLElement>('[data-part="value"]')!;
        const borderOf = () => getComputedStyle(value).outlineColor;

        await step(
            'At rest the name is plain text, with no line under it',
            async () => {
                await expect(getComputedStyle(box).borderBottomWidth).toBe(
                    '0px'
                );
                await expect(borderOf()).toBe('rgba(0, 0, 0, 0)');
            }
        );

        await step(
            'Focus shows the focus ring in the place of the border',
            async () => {
                // Synthetic pointer events don't set :hover, so the steps check focus and the error, not the hover.
                await userEvent.click(name);
                // The probe adds an element, so it runs once, outside the waitFor that reruns on each change.
                const ring = resolveColor('--outline-color-focus');
                await waitFor(() => expect(borderOf()).toBe(ring));
            }
        );

        await step('An empty name is an error', async () => {
            await userEvent.clear(name);
            await userEvent.tab();
            await waitFor(() =>
                expect(name).toHaveAttribute('aria-invalid', 'true')
            );
            const negative = resolveColor('--border-color-negative');
            // The border fades to its new colour.
            await waitFor(() => expect(borderOf()).toBe(negative));
            await userEvent.type(name, 'Night drives');
            await expect(name).not.toHaveAttribute('aria-invalid');
        });
    },
});

/** A bare text area, like a playlist's description, scrolls its lines inside its own edges, as it has no padding. */
export const PlaylistDescription = meta.story({
    args: {
        label: undefined,
        'aria-label': 'Playlist description',
        variant: 'bare',
        multiline: true,
        rows: 1,
        maxRows: 2,
        defaultValue:
            'Songs for the drive home.\nWindows down.\nThe long way round.\nNo skips.',
    },
    render: (args) => (
        <div data-testid="header" className="w-80">
            <TextField {...args} />
        </div>
    ),
    play: async ({ canvas }) => {
        const description = canvas.getByRole('textbox', {
            name: 'Playlist description',
        });
        const lines = findScroller(description).getBoundingClientRect();
        const header = canvas.getByTestId('header').getBoundingClientRect();
        await expect(lines.left).toBeGreaterThanOrEqual(header.left - 1);
        await expect(lines.right).toBeLessThanOrEqual(header.right + 1);
        await expect(lines.top).toBeGreaterThanOrEqual(header.top - 1);
    },
});

/** An error from elsewhere, like a name that the server refused, keeps the `aria-invalid` that the app sets and its red border. */
export const TakenUsername = meta.story({
    args: {
        label: 'Username',
        placeholder: undefined,
        defaultValue: 'sam',
        required: true,
        'aria-invalid': true,
    },
    play: async ({ canvas }) => {
        const username = canvas.getByRole('textbox', { name: 'Username' });
        await expect(username).toHaveAttribute('aria-invalid', 'true');
        // The border is on the box around the input, which a person sees as the field.
        const box = username.parentElement!.parentElement!;
        await waitFor(() =>
            expect(getComputedStyle(box).borderTopColor).toBe(
                resolveColor('--border-color-negative')
            )
        );
    },
});

// A token resolves to the colour that the browser draws, so a test can compare it with a computed style.
function resolveColor(token: string) {
    const probe = document.createElement('span');
    probe.style.color = `var(${token})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
}

// Notes in a panel that a person narrows with a slider, so the text wraps onto more lines.
function NarrowingNotes(props: ComponentProps<typeof TextField>) {
    const [width, setWidth] = useState(480);

    return (
        <div className="grid w-120 gap-4">
            <Slider
                label="Panel width"
                min={200}
                max={480}
                step={10}
                value={width}
                onValueChange={(next) => setWidth(Number(next))}
            />
            <div
                className="w-(--panel-width)"
                style={{ '--panel-width': `${width}px` }}
            >
                <TextField {...props} />
            </div>
        </div>
    );
}

/** A narrower panel wraps the text onto more lines, and the text area grows to show them. */
export const NarrowNotes = meta.story({
    args: {
        label: 'Notes',
        placeholder: undefined,
        multiline: true,
        rows: 2,
        maxRows: 8,
        defaultValue:
            'Verse one, chorus, verse two, then the bridge and a last chorus that fades out slowly',
    },
    render: (args) => <NarrowingNotes {...args} />,
    play: async ({ canvas, userEvent }) => {
        const notes = canvas.getByRole('textbox', { name: 'Notes' });
        const wide = notes.getBoundingClientRect().height;

        await userEvent.tab();
        await userEvent.keyboard('{Home}');
        await waitFor(() =>
            expect(notes.getBoundingClientRect().height).toBeGreaterThan(
                wide + 1
            )
        );
        await expect(notes.scrollHeight).toBeLessThanOrEqual(
            notes.clientHeight + 1
        );
    },
});
