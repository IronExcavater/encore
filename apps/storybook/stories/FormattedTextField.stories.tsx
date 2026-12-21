import {
    useState,
    type ClipboardEvent,
    type ComponentProps,
    type KeyboardEvent,
} from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

import { Repeat } from '@encore/icons';
import Button from '@encore/ui/Button';
import {
    BOLD,
    ITALIC,
    SLASH_COMMANDS,
    TEXT_SIZE,
} from '@encore/ui/editorCommands';
import Field from '@encore/ui/Field';
import Form from '@encore/ui/Form';
import TextField from '@encore/ui/TextField';
import TextProvider from '@encore/ui/TextProvider';

import preview from '../.storybook/preview';
import { findScroller } from './shared';

const meta = preview.meta({
    title: 'TextField/Formatted',
    component: TextField,
    args: {
        label: 'Notes',
        format: 'markdown',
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
        value: { control: false },
        defaultValue: { control: false },
        start: { control: false },
        end: { control: false },
    },
    render: (args) => (
        <div className="w-96">
            <TextField {...args} />
        </div>
    ),
});

// The editor loads as its own chunk, which can take long on a busy machine.
const LOAD = { timeout: 10000 };

/**
 * A person formats notes on a song as they type: markdown like `**bold**`, keys like Ctrl+I, and `/` for a block.
 * The app gets markdown back.
 */
export const SongNotes = meta.story({
    args: {
        placeholder: 'What do you hear in this song?',
        // Song titles and slang aren't in a dictionary, so the notes skip the spelling check.
        spellCheck: false,
        onValueChange: fn(),
    },
    play: async ({ canvas, userEvent, args, step }) => {
        // Only a markdown field sends markdown, so the check narrows the args.
        const { onValueChange } = args.format === 'markdown' ? args : {};
        const notes = await canvas.findByRole(
            'textbox',
            { name: 'Notes' },
            LOAD
        );
        await waitFor(() =>
            expect(notes).toHaveAttribute('contenteditable', 'true')
        );

        await step('Typing props reach the text', async () => {
            await expect(notes).toHaveAttribute('spellcheck', 'false');
        });

        await step('The empty field names its hint', async () => {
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
            await expect(onValueChange).toHaveBeenLastCalledWith(
                expect.stringContaining('**Chorus**')
            );
        });

        await step('A key formats the next words', async () => {
            await userEvent.keyboard('{Control>}i{/Control}twice');
            await waitFor(() =>
                expect(within(notes).getByText('twice').tagName).toBe('EM')
            );
        });

        await step(
            'A slash opens the commands, and typing filters them',
            async () => {
                await userEvent.keyboard('{Enter}/quo');
                const commands = await canvas.findByRole('listbox', {
                    name: 'Commands',
                });
                await expect(
                    within(commands).getAllByRole('option')
                ).toHaveLength(1);
                await expect(
                    within(commands).getByRole('option', { name: 'Quote' })
                ).toHaveAttribute('aria-selected', 'true');
                await expect(notes).toHaveAttribute(
                    'aria-activedescendant',
                    within(commands).getByRole('option', { name: 'Quote' }).id
                );
            }
        );

        await step('Enter runs the command in place of the slash', async () => {
            await userEvent.keyboard('{Enter}Turn it up');
            await waitFor(() =>
                expect(
                    canvas.queryByRole('listbox', { name: 'Commands' })
                ).not.toBeInTheDocument()
            );
            await expect(onValueChange).toHaveBeenLastCalledWith(
                expect.stringContaining('> Turn it up')
            );
        });

        await step(
            'A pasted address links all of it, also right after a word',
            async () => {
                // The address ends in the last letter of the word before it, which hid that letter from the link.
                await userEvent.keyboard('{Enter}{Enter}Listen');
                await userEvent.paste('https://example.com/session');
                const link = await within(notes).findByRole('link');
                await expect(link).toHaveTextContent(
                    /^https:\/\/example\.com\/session$/
                );
                await expect(link).toHaveAttribute(
                    'href',
                    'https://example.com/session'
                );
            }
        );

        await step(
            'A paste over all the text links all of the address',
            async () => {
                // All the text starts before the first line, one place before the pasted letters.
                await userEvent.keyboard('{Control>}a{/Control}');
                await userEvent.paste('See https://example.com/demo');
                const link = await within(notes).findByRole('link', {
                    name: /demo/,
                });
                await expect(link).toHaveTextContent(
                    /^https:\/\/example\.com\/demo$/
                );
                await expect(link).toHaveAttribute(
                    'href',
                    'https://example.com/demo'
                );
            }
        );
    },
});

/**
 * Text that a person chooses gets a menu above it, and an empty line gets the same menu beside it. A button with an
 * arrow opens a group, like the lists. Alt+F10 moves focus to the menu, and Escape gives it back to the text.
 */
export const FloatingMenu = meta.story({
    args: {
        label: 'Caption',
        defaultValue: 'Live at the harbour',
        onValueChange: fn(),
    },
    play: async ({ canvas, userEvent, args, step }) => {
        // Only a markdown field sends markdown, so the check narrows the args.
        const { onValueChange } = args.format === 'markdown' ? args : {};
        const caption = await canvas.findByRole(
            'textbox',
            { name: 'Caption' },
            LOAD
        );

        await step('A selection shows the menu', async () => {
            await userEvent.click(caption);
            // The editor's own Ctrl+A chooses all of the text.
            await userEvent.keyboard('{Control>}a{/Control}');
            // The menu makes a new toolbar each time it shows, so the check finds it again.
            await waitFor(() =>
                expect(
                    within(
                        canvas.getByRole('toolbar', { name: 'Formatting' })
                    ).getByRole('button', { name: 'Bold' })
                ).toHaveAttribute('aria-pressed', 'false')
            );
        });

        await step(
            'Alt+F10 reaches the menu, and a format applies to the selection',
            async () => {
                await userEvent.keyboard('{Alt>}{F10}{/Alt}');
                const formats = canvas.getByRole('toolbar', {
                    name: 'Formatting',
                });
                const bold = within(formats).getByRole('button', {
                    name: 'Bold',
                });
                await waitFor(() =>
                    expect(
                        within(formats).getByRole('button', {
                            name: 'Text size',
                        })
                    ).toHaveFocus()
                );
                // The line has two tools, Text size and List, before Bold.
                await expect(
                    within(formats).queryByRole('button', { name: 'Block' })
                ).toBeNull();
                await userEvent.keyboard('{ArrowRight}{ArrowRight}');
                await expect(bold).toHaveFocus();
                await userEvent.keyboard('{Enter}');
                await waitFor(() =>
                    expect(bold).toHaveAttribute('aria-pressed', 'true')
                );
                await expect(onValueChange).toHaveBeenLastCalledWith(
                    '**Live at the harbour**'
                );
            }
        );

        await step(
            'Escape in the menu gives focus back to the text',
            async () => {
                await userEvent.keyboard('{Alt>}{F10}{/Alt}');
                const formats = canvas.getByRole('toolbar', {
                    name: 'Formatting',
                });
                await waitFor(() =>
                    expect(formats).toContainElement(
                        document.activeElement as HTMLElement
                    )
                );
                await userEvent.keyboard('{Escape}');
                await waitFor(() => expect(caption).toHaveFocus());
            }
        );

        // The hint is generated text, so a person sees what the line's ::before shows.
        const readHint = (line: Element) =>
            getComputedStyle(line, '::before').content;

        await step(
            'The hint of an empty line stays while a menu of the toolbar changes the line',
            async () => {
                await userEvent.keyboard('{ArrowRight}{Enter}');
                const line = within(caption).getAllByRole('paragraph')[1];
                if (!line) throw new Error('The empty line is missing');
                await waitFor(() =>
                    expect(readHint(line)).toContain('Type / for commands')
                );
                await userEvent.click(
                    within(
                        canvas.getByRole('toolbar', { name: 'Formatting' })
                    ).getByRole('button', { name: 'Text size' })
                );
                const headingRow = await within(document.body).findByRole(
                    'menuitemradio',
                    { name: /Heading 1/ }
                );
                await expect(readHint(line)).toContain('Type / for commands');
                // The rows explain themselves, so the menu shows no heading, and a screen reader still hears the name.
                const sizes = within(document.body).getByRole('menu');
                await expect(within(sizes).queryByText('Text size')).toBeNull();
                await expect(
                    within(sizes).getByRole('group', { name: 'Text size' })
                ).toBeInTheDocument();
                await userEvent.click(headingRow);
                const title = await within(caption).findByRole('heading', {
                    level: 1,
                });
                await expect(readHint(title)).toContain('Type / for commands');
            }
        );

        await step('The hint goes when focus leaves the field', async () => {
            await userEvent.click(document.body);
            const title = within(caption).getByRole('heading', { level: 1 });
            await waitFor(() =>
                expect(readHint(title)).not.toContain('Type / for commands')
            );
            await userEvent.click(caption);
        });

        const findList = () =>
            within(
                canvas.getByRole('toolbar', { name: 'Formatting' })
            ).getByRole('button', { name: 'List' });

        await step(
            'An empty line shows the same menu, and its list menu turns the line into a task',
            async () => {
                await userEvent.keyboard('{Control>}a{/Control}{Backspace}');
                await waitFor(() => expect(findList()).toBeVisible());
                await userEvent.click(findList());
                // The menu sits in a portal, outside the canvas.
                const body = within(document.body);
                await userEvent.click(
                    await body.findByRole('menuitemradio', {
                        name: /Task list/,
                    })
                );
                await waitFor(() => expect(caption).toHaveFocus());
            }
        );

        await step('The menu stays on the empty task', async () => {
            await waitFor(() => expect(findList()).toBeVisible());
        });

        await step('Typing in the task hides the menu', async () => {
            await userEvent.keyboard('Soundcheck');
            await waitFor(() =>
                expect(
                    canvas.queryByRole('toolbar', { name: 'Formatting' })
                ).not.toBeInTheDocument()
            );
            await waitFor(() =>
                expect(onValueChange).toHaveBeenLastCalledWith(
                    '- [ ] Soundcheck'
                )
            );
        });

        await step(
            'More formats holds the blocks, and Quote turns the line into a quote',
            async () => {
                await userEvent.keyboard('{Control>}a{/Control}');
                await canvas.findByRole('toolbar', { name: 'Formatting' });
                // The menu makes a new toolbar as it shows, so focus in it means the buttons stay.
                await userEvent.keyboard('{Alt>}{F10}{/Alt}');
                const formats = canvas.getByRole('toolbar', {
                    name: 'Formatting',
                });
                await waitFor(() =>
                    expect(formats).toContainElement(
                        document.activeElement as HTMLElement
                    )
                );
                await userEvent.click(
                    within(formats).getByRole('button', {
                        name: 'More formats',
                    })
                );
                await userEvent.click(
                    await within(document.body).findByRole('menuitemcheckbox', {
                        name: /Quote/,
                    })
                );
                await waitFor(() =>
                    expect(onValueChange).toHaveBeenLastCalledWith(
                        '> Soundcheck'
                    )
                );
            }
        );
    },
});

/**
 * In a window narrower than the floating menu, its last tools fold into More, and a menu inside More keeps the
 * floating menu open.
 */
export const SmallWindow = meta.story({
    args: {
        label: 'Caption',
        defaultValue: 'Live at the harbour',
        onValueChange: fn(),
    },
    parameters: {
        viewport: {
            options: {
                small: {
                    name: 'Small window',
                    styles: { width: '180px', height: '600px' },
                },
            },
        },
    },
    globals: { viewport: { value: 'small' } },
    render: (args) => <TextField {...args} />,
    play: async ({ canvas, userEvent, args, step }) => {
        // Only a markdown field sends markdown, so the check narrows the args.
        const { onValueChange } = args.format === 'markdown' ? args : {};
        const caption = await canvas.findByRole(
            'textbox',
            { name: 'Caption' },
            LOAD
        );
        const body = within(document.body);

        await step(
            'The floating menu folds its last tools into More',
            async () => {
                await userEvent.click(caption);
                await userEvent.keyboard('{Control>}a{/Control}');
                await canvas.findByRole('toolbar', { name: 'Formatting' });
                // The menu makes a new toolbar as it shows, so focus in it means the buttons stay.
                await userEvent.keyboard('{Alt>}{F10}{/Alt}');
                const formats = canvas.getByRole('toolbar', {
                    name: 'Formatting',
                });
                await waitFor(() =>
                    expect(
                        within(formats).getByRole('button', {
                            name: 'Text size',
                        })
                    ).toHaveFocus()
                );
                for (const name of ['Bold', 'Italic', 'More']) {
                    await expect(
                        within(formats).getByRole('button', { name })
                    ).toBeVisible();
                }
            }
        );

        await step(
            'A menu inside More keeps the floating menu open, and Quote turns the line into a quote',
            async () => {
                // The toolbar loops, so the key before Text size reaches More.
                await userEvent.keyboard('{ArrowLeft}');
                await expect(
                    canvas.getByRole('button', { name: 'More' })
                ).toHaveFocus();
                // A submenu opened by the pointer blocks the test's pointer, so the keys open the levels.
                await userEvent.keyboard('{Enter}');
                await body.findByRole('menuitem', { name: 'More formats' });
                // The menu takes focus after it opens, and the keys before that would go to the toolbar.
                await waitFor(() =>
                    expect(body.getByRole('menu')).toContainElement(
                        document.activeElement as HTMLElement
                    )
                );
                await userEvent.keyboard('{End}{ArrowRight}');
                // The window has no room beside More, so the level drills down and starts at its Back row.
                await waitFor(() =>
                    expect(
                        body.getByRole('menuitem', {
                            name: 'Back, More formats',
                        })
                    ).toHaveFocus()
                );
                await expect(
                    canvas.getByRole('toolbar', { name: 'Formatting' })
                ).toBeInTheDocument();
                await userEvent.keyboard('{End}{ArrowUp}{Enter}');
                await waitFor(() =>
                    expect(onValueChange).toHaveBeenLastCalledWith(
                        '> Live at the harbour'
                    )
                );
            }
        );
    },
});

/**
 * Long notes get a toolbar above the text: a menu for the text size and one for the list, then a button for each format
 * and block, and the history. In a narrow panel the last tools fold into More, and Bold, Italic and the text size
 * fold last.
 */
export const LinerNotes = meta.story({
    args: {
        label: 'Liner notes',
        menu: 'fixed',
        rows: 4,
        maxRows: 8,
        defaultValue: 'Recorded in one take.',
        onValueChange: fn(),
    },
    render: (args) => (
        <div data-testid="panel" className="w-96">
            <TextField {...args} />
        </div>
    ),
    play: async ({ canvas, userEvent, args, step }) => {
        // Only a markdown field sends markdown, so the check narrows the args.
        const { onValueChange } = args.format === 'markdown' ? args : {};
        const notes = await canvas.findByRole(
            'textbox',
            { name: 'Liner notes' },
            LOAD
        );
        const toolbar = canvas.getByRole('toolbar', { name: 'Formatting' });

        await step(
            'The text scrolls through the padding from the toolbar line to the border',
            async () => {
                // The text is short, so the scroll area is the nearest element that can scroll, not one that does.
                let scroller = notes.parentElement;
                while (
                    scroller &&
                    !/auto|scroll/.test(getComputedStyle(scroller).overflowY)
                ) {
                    scroller = scroller.parentElement;
                }
                const edges = scroller?.getBoundingClientRect();
                const line = toolbar.getBoundingClientRect();
                const border = canvas
                    .getByTestId('panel')
                    .getBoundingClientRect();
                await expect(edges?.top).toBeCloseTo(line.bottom, 0);
                await expect(edges?.left).toBeCloseTo(border.left + 1, 0);
                await expect(edges?.right).toBeCloseTo(border.right - 1, 0);
            }
        );

        await step(
            'The toolbar is one tab stop, and the arrow keys move inside it',
            async () => {
                await userEvent.click(notes);
                await userEvent.tab({ shift: true });
                const size = within(toolbar).getByRole('button', {
                    name: 'Text size',
                });
                await expect(size).toHaveFocus();
                await userEvent.keyboard('{ArrowRight}');
                await expect(
                    within(toolbar).getByRole('button', { name: 'List' })
                ).toHaveFocus();
            }
        );

        // The menus sit in a portal, outside the canvas.
        const body = within(document.body);
        const more = within(toolbar).getByRole('button', { name: 'More' });

        await step(
            'A narrow toolbar folds its last tools into More',
            async () => {
                for (const name of ['Text size', 'Bold', 'Italic']) {
                    await expect(
                        within(toolbar).getByRole('button', { name })
                    ).toBeVisible();
                }
                await expect(
                    within(toolbar).queryByRole('button', { name: 'Undo' })
                ).toBeNull();
                await userEvent.click(more);
                const undo = await body.findByRole('menuitem', {
                    name: /^Undo/,
                });
                // The menu fades in, so the check waits until it shows.
                await waitFor(() => expect(undo).toBeVisible());
                for (const name of [/^Quote/, /^Code block/]) {
                    await expect(
                        body.getByRole('menuitemcheckbox', { name })
                    ).toHaveAttribute('aria-checked', 'false');
                }
                await userEvent.keyboard('{Escape}');
                await waitFor(() => expect(more).toHaveFocus());
            }
        );

        const choose = async (menu: string, row: RegExp) => {
            await userEvent.click(
                within(toolbar).getByRole('button', { name: menu })
            );
            await userEvent.click(
                await body.findByRole('menuitemradio', { name: row })
            );
            // The editor takes focus on the next frame, and a busy WebKit can paint no frame for a while.
            await waitFor(() => expect(notes).toHaveFocus());
        };

        await step(
            'Each format is a button, so the toolbar has no menu of toggles',
            async () => {
                for (const name of ['Block', 'More formats']) {
                    await expect(
                        within(toolbar).queryByRole('button', { name })
                    ).toBeNull();
                }
                for (const name of [
                    'Underline',
                    'Strikethrough',
                    'Highlight',
                    'Inline code',
                ]) {
                    await expect(
                        within(toolbar).getByRole('button', { name })
                    ).toHaveAttribute('aria-pressed', 'false');
                }
            }
        );

        await step(
            'A size menu changes the line, and shows its choice',
            async () => {
                const style = within(toolbar).getByRole('button', {
                    name: 'Text size',
                });
                await userEvent.click(style);
                await userEvent.click(
                    await body.findByRole('menuitemradio', {
                        name: /Heading 2/,
                    })
                );
                await waitFor(() =>
                    expect(onValueChange).toHaveBeenLastCalledWith(
                        '## Recorded in one take.'
                    )
                );
                // The editor takes focus on the next frame, and a busy WebKit can paint no frame for a while.
                await waitFor(() => expect(notes).toHaveFocus());
                await userEvent.click(style);
                await expect(
                    await body.findByRole('menuitemradio', {
                        name: /Heading 2/,
                    })
                ).toHaveAttribute('aria-checked', 'true');
                await userEvent.keyboard('{Escape}');
                await waitFor(() => expect(style).toHaveFocus());
                await userEvent.click(notes);
            }
        );

        await step(
            'A list on a heading makes a list item without the heading size',
            async () => {
                await choose('List', /Bulleted list/);
                await waitFor(() =>
                    expect(onValueChange).toHaveBeenLastCalledWith(
                        '- Recorded in one take.'
                    )
                );
                await expect(
                    within(toolbar).getByRole('button', { name: 'List' })
                ).toHaveAttribute('data-active');
            }
        );

        await step(
            'The current choice again turns the line back into a paragraph',
            async () => {
                await choose('List', /Bulleted list/);
                await waitFor(() =>
                    expect(onValueChange).toHaveBeenLastCalledWith(
                        'Recorded in one take.'
                    )
                );
                await expect(
                    within(toolbar).getByRole('button', { name: 'List' })
                ).not.toHaveAttribute('data-active');
            }
        );

        await step(
            'A choice from a menu keeps the selection on each frame',
            async () => {
                await userEvent.click(notes);
                const line = within(notes).getByText('Recorded in one take.');
                const words = line.firstChild;
                if (!words) throw new Error('The line has no text.');
                // A synthetic key doesn't move a caret, so the test selects "take." as a drag would.
                getSelection()?.setBaseAndExtent(words, 16, words, 21);
                await waitFor(() =>
                    expect(getSelection()?.toString()).toBe('take.')
                );
                // The flash lasts a frame or two, so the test reads the selection on each frame.
                const moved: string[] = [];
                let sampling = true;
                const sample = () => {
                    if (!sampling) return;
                    const text = getSelection()?.toString() ?? '';
                    if (document.activeElement === notes && text !== 'take.') {
                        moved.push(text);
                    }
                    requestAnimationFrame(sample);
                };
                requestAnimationFrame(sample);
                await userEvent.click(
                    within(toolbar).getByRole('button', {
                        name: 'Text size',
                    })
                );
                await userEvent.click(
                    await body.findByRole('menuitemradio', {
                        name: /Heading 2/,
                    })
                );
                await waitFor(() => expect(notes).toHaveFocus());
                await waitFor(() =>
                    expect(getSelection()?.toString()).toBe('take.')
                );
                await new Promise(requestAnimationFrame);
                sampling = false;
                await expect(moved).toEqual([]);
            }
        );

        await step(
            'The link button opens a small popover with the address and a save button',
            async () => {
                await userEvent.keyboard('{Control>}a{/Control}');
                await userEvent.click(
                    within(toolbar).getByRole('button', { name: 'Link' })
                );
                const popover = await body.findByRole('dialog', {
                    name: 'Link',
                });
                const address = within(popover).getByRole('textbox', {
                    name: 'Link address',
                });
                await waitFor(() => expect(address).toHaveFocus());
                const save = within(popover).getByRole('button', {
                    name: 'Save link',
                });
                // A press outside cancels, so the popover needs no button for it.
                await expect(
                    within(popover).queryByRole('button', { name: 'Cancel' })
                ).toBeNull();
                // The popover fades in, so the check waits until it shows.
                await waitFor(() => expect(save).toBeVisible());
                // The popover holds one row, so once it has grown in it is little taller than its button.
                await waitFor(() =>
                    expect(
                        popover.getBoundingClientRect().height
                    ).toBeLessThanOrEqual(
                        save.getBoundingClientRect().height + 16
                    )
                );
            }
        );

        await step(
            'The chosen text stays marked while the address has focus',
            async () => {
                // A highlight paints no style that a test can read, so the test reads the registered highlight.
                const held = CSS.highlights.get('held-selection');
                const ranges = held ? [...held] : [];
                await expect(ranges.map(String)).toEqual([
                    'Recorded in one take.',
                ]);
            }
        );

        await step(
            'The save button saves the link, and the popover fades out where it was',
            async () => {
                const popover = body.getByRole('dialog', { name: 'Link' });
                await userEvent.type(
                    within(popover).getByRole('textbox', {
                        name: 'Link address',
                    }),
                    'https://example.com/session'
                );
                const start = popover.getBoundingClientRect();
                const moves: number[] = [];
                let sampling = true;
                const sample = () => {
                    if (!sampling || !popover.isConnected) return;
                    const now = popover.getBoundingClientRect();
                    moves.push(
                        Math.abs(now.left - start.left) +
                            Math.abs(now.top - start.top)
                    );
                    requestAnimationFrame(sample);
                };
                requestAnimationFrame(sample);
                await userEvent.click(
                    within(popover).getByRole('button', { name: 'Save link' })
                );
                await waitFor(() =>
                    expect(
                        within(notes).getByRole('link', {
                            name: 'Recorded in one take.',
                        })
                    ).toBeVisible()
                );
                await expect(notes).toHaveFocus();
                // The popover fades out, so the check waits until it goes.
                await waitFor(() =>
                    expect(
                        body.queryByRole('dialog', { name: 'Link' })
                    ).not.toBeInTheDocument()
                );
                sampling = false;
                await expect(moves.filter((move) => move > 1)).toEqual([]);
                await expect(CSS.highlights.has('held-selection')).toBe(false);
            }
        );

        await step(
            'Enter saves, and a press outside closes the popover with no change',
            async () => {
                await userEvent.click(
                    within(toolbar).getByRole('button', { name: 'Link' })
                );
                const address = await body.findByRole('textbox', {
                    name: 'Link address',
                });
                await waitFor(() => expect(address).toHaveFocus());
                await userEvent.type(address, '/take-one{Enter}');
                await waitFor(() =>
                    expect(
                        within(notes).getByRole('link', {
                            name: 'Recorded in one take.',
                        })
                    ).toHaveAttribute(
                        'href',
                        'https://example.com/session/take-one'
                    )
                );
                await userEvent.click(
                    within(toolbar).getByRole('button', { name: 'Link' })
                );
                const again = await body.findByRole('textbox', {
                    name: 'Link address',
                });
                await waitFor(() => expect(again).toHaveFocus());
                await userEvent.type(again, '/take-two');
                await userEvent.click(document.body);
                await waitFor(() =>
                    expect(
                        body.queryByRole('dialog', { name: 'Link' })
                    ).not.toBeInTheDocument()
                );
                await expect(
                    within(notes).getByRole('link', {
                        name: 'Recorded in one take.',
                    })
                ).toHaveAttribute(
                    'href',
                    'https://example.com/session/take-one'
                );
            }
        );

        await step('Undo in More takes back the last address', async () => {
            await userEvent.click(canvas.getByRole('button', { name: 'More' }));
            await userEvent.click(
                await body.findByRole('menuitem', { name: /^Undo/ })
            );
            await waitFor(() => expect(notes).toHaveFocus());
            await waitFor(() =>
                expect(within(notes).getByRole('link')).toHaveAttribute(
                    'href',
                    'https://example.com/session'
                )
            );
        });

        await step(
            'With only a caret on an empty line, the popover opens at it and the caret stays shown',
            async () => {
                await userEvent.keyboard(
                    '{Control>}a{/Control}{ArrowRight}{Enter}'
                );
                await userEvent.click(
                    within(toolbar).getByRole('button', { name: 'Link' })
                );
                const popover = await body.findByRole('dialog', {
                    name: 'Link',
                });
                await waitFor(() =>
                    expect(
                        within(popover).getByRole('textbox', {
                            name: 'Link address',
                        })
                    ).toHaveFocus()
                );
                const text = notes.getBoundingClientRect();
                const at = popover.getBoundingClientRect();
                await expect(at.top).toBeGreaterThan(text.top);
                await expect(at.left).toBeGreaterThanOrEqual(text.left - 1);
                // The held caret is only a picture with no role, so the test finds it by its attribute.
                await expect(
                    document.querySelector('[data-held-caret]')
                ).toBeVisible();
                await userEvent.keyboard('{Escape}');
                await waitFor(() => expect(notes).toHaveFocus());
                await expect(
                    document.querySelector('[data-held-caret]')
                ).toBeNull();
            }
        );

        await step(
            'Past the most lines, the lines scroll under the library bar',
            async () => {
                await userEvent.keyboard(
                    '{Enter}Side A{Enter}Side B{Enter}Bonus{Enter}Demo{Enter}Live{Enter}Remix{Enter}Credits{Enter}Thanks'
                );
                const scroller = findScroller(notes);
                // A ScrollArea hides the browser's bar, so its viewport has no bar width.
                await expect(getComputedStyle(scroller).scrollbarWidth).toBe(
                    'none'
                );
                // The new lines push the caret past the most rows, so the lines scroll to show it.
                await waitFor(() =>
                    expect(scroller.scrollTop).toBeGreaterThan(0)
                );
            }
        );

        await step(
            'A panel that grows to fit every tool closes More, and focus stays on the toolbar',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'More' })
                );
                await body.findByRole('menu');
                // A person widens the panel, as a resize handle would.
                const panel = canvas.getByTestId('panel');
                panel.style.width = '640px';
                await waitFor(() =>
                    expect(body.queryByRole('menu')).not.toBeInTheDocument()
                );
                await waitFor(() =>
                    expect(
                        canvas.getByRole('button', { name: 'Redo' })
                    ).toHaveFocus()
                );
                panel.style.width = '';
            }
        );

        await step(
            'Link in More opens the popover with focus in the address',
            async () => {
                const panel = canvas.getByTestId('panel');
                panel.style.width = '200px';
                await waitFor(() =>
                    expect(
                        within(toolbar).queryByRole('button', { name: 'Link' })
                    ).not.toBeInTheDocument()
                );
                await userEvent.click(notes);
                await userEvent.keyboard('{Control>}a{/Control}');
                await userEvent.click(
                    canvas.getByRole('button', { name: 'More' })
                );
                await userEvent.click(
                    await body.findByRole('menuitem', { name: /^Link/ })
                );
                const address = await body.findByRole('textbox', {
                    name: 'Link address',
                });
                await waitFor(() => expect(address).toHaveFocus());
                await userEvent.keyboard('{Escape}');
                await waitFor(() => expect(notes).toHaveFocus());
                panel.style.width = '';
            }
        );
    },
});

/**
 * An app picks the parts of the menu and the slash commands, and adds its own, like a break before the encore.
 */
export const Setlist = meta.story({
    args: {
        label: 'Setlist',
        menu: 'fixed',
        rows: 4,
        toolbar: [TEXT_SIZE, 'separator', BOLD, ITALIC],
        slashCommands: [
            ...SLASH_COMMANDS,
            {
                id: 'encore-break',
                label: 'Encore break',
                icon: Repeat,
                aliases: ['break'],
                run: (chain) =>
                    chain.setHorizontalRule().insertContent('Encore'),
            },
        ],
        onValueChange: fn(),
    },
    argTypes: {
        toolbar: { control: false },
        slashCommands: { control: false },
    },
    play: async ({ canvas, userEvent, args, step }) => {
        // Only a markdown field sends markdown, so the check narrows the args.
        const { onValueChange } = args.format === 'markdown' ? args : {};
        const setlist = await canvas.findByRole(
            'textbox',
            { name: 'Setlist' },
            LOAD
        );
        const toolbar = canvas.getByRole('toolbar', { name: 'Formatting' });

        await step(
            'The toolbar has only the parts that the app chose',
            async () => {
                await expect(
                    within(toolbar).getByRole('button', { name: 'Text size' })
                ).toBeVisible();
                await expect(
                    within(toolbar).queryByRole('button', { name: 'Link' })
                ).not.toBeInTheDocument();
            }
        );

        await step("The slash menu has the app's own command", async () => {
            await userEvent.click(setlist);
            await userEvent.keyboard('Opener{Enter}/enc');
            const commands = await canvas.findByRole('listbox', {
                name: 'Commands',
            });
            await expect(within(commands).getAllByRole('option')).toHaveLength(
                1
            );
            await userEvent.keyboard('{Enter}');
            await waitFor(() =>
                expect(onValueChange).toHaveBeenLastCalledWith(
                    expect.stringMatching(/Opener\s+---\s+Encore/)
                )
            );
        });

        await step(
            'A slash command on a line of its type turns the type off',
            async () => {
                await userEvent.keyboard('{Enter}/quote');
                await canvas.findByRole('listbox', { name: 'Commands' });
                await userEvent.keyboard('{Enter}/quote');
                await canvas.findByRole('listbox', { name: 'Commands' });
                await userEvent.keyboard('{Enter}Thanks');
                await waitFor(() =>
                    expect(onValueChange).toHaveBeenLastCalledWith(
                        expect.stringMatching(/Encore\s+Thanks$/)
                    )
                );
            }
        );

        await step(
            'The arrows reach a command past the end of the list',
            async () => {
                await userEvent.keyboard('{Enter}/');
                const commands = await canvas.findByRole('listbox', {
                    name: 'Commands',
                });
                const options = within(commands).getAllByRole('option');
                const last = options.at(-1);
                if (!last) throw new Error('The menu has no commands.');
                // The app's own command makes the list longer than the menu, and ArrowUp goes round to the last one.
                await userEvent.keyboard('{ArrowUp}');
                await waitFor(() =>
                    expect(last).toHaveAttribute('aria-selected', 'true')
                );
                const scroller = findScroller(last);
                // A ScrollArea hides the browser's bar, so its viewport has no bar width.
                await expect(getComputedStyle(scroller).scrollbarWidth).toBe(
                    'none'
                );
                await waitFor(() =>
                    expect(
                        last.getBoundingClientRect().bottom
                    ).toBeLessThanOrEqual(
                        scroller.getBoundingClientRect().bottom + 1
                    )
                );
                await userEvent.keyboard('{Escape}');
            }
        );

        const findDivider = () => within(setlist).queryByRole('separator');
        // A chosen divider shows the focus ring, so a person sees what the next key removes.
        const expectChosen = async () => {
            const divider = findDivider();
            if (!divider) throw new Error('The divider is missing');
            await waitFor(() =>
                expect(getComputedStyle(divider).outlineStyle).toBe('solid')
            );
        };
        // A double click chooses the word, and an arrow puts the caret at one edge of it.
        const putCaret = async (word: string, key: string) => {
            await userEvent.dblClick(within(setlist).getByText(word));
            await userEvent.keyboard(key);
        };

        await step(
            'Backspace at the start of a line with text chooses the divider, and a second one removes it',
            async () => {
                await putCaret('Encore', '{ArrowLeft}');
                await userEvent.keyboard('{Backspace}');
                await expectChosen();
                await expect(within(setlist).getByText('Encore')).toBeVisible();
                await userEvent.keyboard('{Backspace}');
                await waitFor(() => expect(findDivider()).toBeNull());
                await expect(onValueChange).toHaveBeenLastCalledWith(
                    expect.stringMatching(/^Opener\s+Encore\s+Thanks/)
                );
            }
        );

        await step(
            'Backspace on an empty line after a divider removes the line and chooses the divider',
            async () => {
                // The arrow menu left a slash on the last line, and Backspace takes it away.
                await putCaret('/', '{ArrowRight}');
                await userEvent.keyboard('{Backspace}---');
                await waitFor(() => expect(findDivider()).toBeVisible());
                // Backspace just after the dashes turns the divider back into dashes, so a letter comes and goes first.
                await userEvent.keyboard('x{Backspace}{Backspace}');
                await expectChosen();
                await userEvent.keyboard('{Backspace}');
                await waitFor(() => expect(findDivider()).toBeNull());
                await expect(onValueChange).toHaveBeenLastCalledWith(
                    expect.stringMatching(/Thanks$/)
                );
            }
        );

        await step(
            'Delete at the end of a line before a divider chooses it, and a second one removes it',
            async () => {
                await userEvent.keyboard('{Enter}---Applause');
                await putCaret('Thanks', '{ArrowRight}');
                await userEvent.keyboard('{Delete}');
                await expectChosen();
                await userEvent.keyboard('{Delete}');
                await waitFor(() => expect(findDivider()).toBeNull());
                await expect(onValueChange).toHaveBeenLastCalledWith(
                    expect.stringMatching(/Thanks\s+Applause$/)
                );
            }
        );

        await step(
            'Backspace after a divider at the start chooses it, and a second one removes it',
            async () => {
                await userEvent.keyboard(
                    '{Control>}a{/Control}{Backspace}---Encore'
                );
                await putCaret('Encore', '{ArrowLeft}');
                await userEvent.keyboard('{Backspace}');
                await expectChosen();
                await userEvent.keyboard('{Backspace}');
                await waitFor(() => expect(findDivider()).toBeNull());
                await expect(onValueChange).toHaveBeenLastCalledWith('Encore');
            }
        );
    },
});

/**
 * The app keeps the value, and it refuses an edit by keeping its old value, as with a native field. Public notes take
 * no hashtags, so a typed `#` goes away.
 */
export const PublicNotes = meta.story({
    args: { label: 'Public notes' },
    render: (args) => <TaglessNotes label={args.label} />,
    play: async ({ canvas, userEvent, step }) => {
        const notes = await canvas.findByRole(
            'textbox',
            { name: 'Public notes' },
            LOAD
        );

        await step(
            'A refused edit goes back to the value of the app',
            async () => {
                await userEvent.click(notes);
                await userEvent.keyboard('#');
                await waitFor(() => expect(notes).not.toHaveTextContent('#'));
                await expect(notes).toHaveTextContent('Live at the harbour');
                // The Field checks the restored text, so its rule is met again.
                await waitFor(() =>
                    expect(
                        canvas.getByText('Leave out hashtags.')
                    ).toHaveTextContent('Done: Leave out hashtags.')
                );
            }
        );

        await step('An edit that the app takes stays', async () => {
            await userEvent.keyboard('!');
            await waitFor(() => expect(notes).toHaveTextContent('!'));
        });
    },
});

/**
 * A saved draft can be longer than the limit, as with a native field: the text stays, and a person can only shorten it.
 */
export const LongDraft = meta.story({
    args: { label: 'Draft' },
    render: (args) => <DraftNotes label={args.label} />,
    play: async ({ canvas, userEvent, step }) => {
        const draft = await canvas.findByRole(
            'textbox',
            { name: 'Draft' },
            LOAD
        );

        await step('The draft keeps all of its text', async () => {
            await expect(draft).toHaveTextContent(
                'Two new songs, a demo and a live take'
            );
            await expect(canvas.getByText('37/20')).toBeVisible();
        });

        await step('Typing adds nothing past the limit', async () => {
            await userEvent.click(draft);
            await userEvent.keyboard('x');
            await expect(draft).not.toHaveTextContent('x');
        });

        await step('Backspace shortens the draft', async () => {
            // A click can leave the caret at the start, so it moves past one letter first.
            await userEvent.keyboard('{ArrowRight}{Backspace}');
            await waitFor(() =>
                expect(canvas.getByText('36/20')).toBeVisible()
            );
        });

        await step('Undo puts the deleted letter back', async () => {
            await userEvent.keyboard('{Control>}z{/Control}');
            await waitFor(() =>
                expect(canvas.getByText('37/20')).toBeVisible()
            );
        });

        await step('Redo deletes the letter again', async () => {
            await userEvent.keyboard('{Control>}y{/Control}');
            await waitFor(() =>
                expect(canvas.getByText('36/20')).toBeVisible()
            );
        });

        await step('The app can put the whole draft back', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Restore draft' })
            );
            await waitFor(() =>
                expect(canvas.getByText('37/20')).toBeVisible()
            );
        });

        await step('A paste keeps the part that fits', async () => {
            await userEvent.click(draft);
            await userEvent.keyboard('{Control>}a{/Control}{Backspace}');
            await waitFor(() => expect(canvas.getByText('0/20')).toBeVisible());
            await userEvent.paste('Two new songs and a live take');
            await waitFor(() =>
                expect(canvas.getByText('20/20')).toBeVisible()
            );
            await expect(draft).toHaveTextContent('Two new songs and a');
        });
    },
});

/**
 * A formatted field in a form works as a plain one: `required` and `maxLength` hold, TextField.Count counts the text,
 * and the form sends markdown.
 */
export const ReleaseNotes = meta.story({
    args: {
        label: 'Release notes',
        name: 'notes',
        required: true,
        maxLength: 60,
        end: <TextField.Count />,
        onBlur: fn(),
        onInvalid: fn(),
        // Release notes stay on one line, so Enter adds no paragraph.
        onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
            if (event.key === 'Enter') event.preventDefault();
        },
        // A pasted note keeps the form's own wording, so the app takes the paste over.
        onPaste: (event: ClipboardEvent<HTMLElement>) => event.preventDefault(),
    },
    render: (args) => (
        <div className="w-96">
            <Form
                onSubmit={(event) => event.preventDefault()}
                className="grid gap-4"
            >
                <Field>
                    <TextField {...args} />
                </Field>
                <div className="flex justify-end gap-2">
                    <Button type="reset" variant="secondary">
                        Discard
                    </Button>
                    <Button type="submit" variant="primary" tone="accent">
                        Publish
                    </Button>
                </div>
            </Form>
        </div>
    ),
    play: async ({ canvas, userEvent, args, step }) => {
        const notes = await canvas.findByRole(
            'textbox',
            { name: 'Release notes' },
            LOAD
        );

        await step(
            'An empty required field stops the form and names the problem',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Publish' })
                );
                await waitFor(() =>
                    expect(notes).toHaveAttribute('aria-invalid', 'true')
                );
                await expect(notes).toHaveFocus();
                // The browser checks the form's text area, so the app's handler hears of the problem.
                await expect(args.onInvalid).toHaveBeenCalled();
            }
        );

        await step(
            'Typing clears the error and counts the characters',
            async () => {
                await userEvent.keyboard('Two **new** songs');
                await waitFor(() =>
                    expect(notes).not.toHaveAttribute('aria-invalid')
                );
                await expect(canvas.getByText('13/60')).toBeVisible();
            }
        );

        await step('A prevented Enter adds no paragraph', async () => {
            await userEvent.keyboard('{Enter}');
            await expect(notes.querySelectorAll('p')).toHaveLength(1);
        });

        await step('A prevented paste adds no text', async () => {
            await userEvent.paste(' and a demo');
            await expect(notes).toHaveTextContent('Two new songs');
            await expect(notes).not.toHaveTextContent('demo');
        });

        await step('Leaving the text calls the blur handler', async () => {
            await userEvent.tab();
            await expect(notes).not.toHaveFocus();
            await expect(args.onBlur).toHaveBeenCalled();
        });

        await step('Discard empties the field and the count', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Discard' })
            );
            await waitFor(() => expect(notes).toHaveTextContent(''));
            await expect(canvas.getByText('0/60')).toBeVisible();
        });
    },
});

/** An app that lists its own link schemes in TextProvider, like `music:` for a desktop app, lets notes link there. */
export const AppLinks = meta.story({
    args: {
        label: 'Session notes',
        defaultValue: 'The take we kept:',
        onValueChange: fn(),
    },
    render: (args) => (
        <TextProvider navigate={() => {}} linkSchemes={['music']}>
            <div className="w-96">
                <TextField {...args} />
            </div>
        </TextProvider>
    ),
    play: async ({ canvas, userEvent, args, step }) => {
        const { onValueChange } = args.format === 'markdown' ? args : {};
        const notes = await canvas.findByRole(
            'textbox',
            { name: 'Session notes' },
            LOAD
        );

        await step('The link button takes an app address', async () => {
            await userEvent.click(notes);
            await userEvent.keyboard('{Control>}a{/Control}{Alt>}{F10}{/Alt}');
            const formats = canvas.getByRole('toolbar', { name: 'Formatting' });
            await waitFor(() =>
                expect(formats).toContainElement(
                    document.activeElement as HTMLElement
                )
            );
            await userEvent.click(
                within(formats).getByRole('button', { name: 'Link' })
            );
            // The popover sits in a portal, outside the canvas.
            const address = await within(document.body).findByRole('textbox', {
                name: 'Link address',
            });
            await userEvent.type(address, 'music:track:6rqhFgbb{Enter}');
            await waitFor(() =>
                expect(
                    within(notes).getByRole('link', {
                        name: 'The take we kept:',
                    })
                ).toHaveAttribute('href', 'music:track:6rqhFgbb')
            );
            await expect(onValueChange).toHaveBeenLastCalledWith(
                '[The take we kept:](music:track:6rqhFgbb)'
            );
        });

        await step(
            'The link button links a chosen address at once',
            async () => {
                const line = within(notes).getByRole('link').parentElement;
                if (!line) throw new Error('The link has no line.');
                // A synthetic key doesn't move a caret, so the test puts it as a click would.
                getSelection()?.setBaseAndExtent(
                    line,
                    line.childNodes.length,
                    line,
                    line.childNodes.length
                );
                await userEvent.keyboard(' lrclib.net');
                // The floating menu hides on a caret, so it shows again only once the editor reads the new range.
                await waitFor(() =>
                    expect(
                        canvas.queryByRole('toolbar', { name: 'Formatting' })
                    ).not.toBeInTheDocument()
                );
                const words = line.lastChild;
                if (!words) throw new Error('The line has no text.');
                getSelection()?.setBaseAndExtent(words, 1, words, 11);
                await waitFor(() =>
                    expect(getSelection()?.toString()).toBe('lrclib.net')
                );
                await canvas.findByRole('toolbar', { name: 'Formatting' });
                // The menu makes a new toolbar as it shows, so focus in it means the buttons stay.
                await userEvent.keyboard('{Alt>}{F10}{/Alt}');
                const formats = canvas.getByRole('toolbar', {
                    name: 'Formatting',
                });
                await waitFor(() =>
                    expect(formats).toContainElement(
                        document.activeElement as HTMLElement
                    )
                );
                await userEvent.click(
                    within(formats).getByRole('button', { name: 'Link' })
                );
                await waitFor(() =>
                    expect(
                        within(notes).getByRole('link', { name: 'lrclib.net' })
                    ).toHaveAttribute('href', 'https://lrclib.net')
                );
                await expect(
                    canvas.queryByRole('textbox', { name: 'Link address' })
                ).not.toBeInTheDocument();
                await expect(notes).toHaveFocus();
            }
        );
    },
});

/** Shared notes show their headings, tasks and links as Text does, and stay focusable for copying. */
export const SharedNotes = meta.story({
    args: {
        readOnly: true,
        defaultValue:
            '## The bridge\n\n- [x] The key changes\n- [ ] The drums drop out\n\nMore in [the liner notes](https://example.com/liner-notes), and the ==hook== at 2:10.',
    },
    play: async ({ canvas, userEvent, step }) => {
        const notes = await canvas.findByRole(
            'textbox',
            { name: 'Notes' },
            LOAD
        );

        await step('The notes show their formatting', async () => {
            await waitFor(() =>
                expect(
                    within(notes).getByRole('heading', { name: 'The bridge' })
                ).toBeVisible()
            );
            await expect(
                within(notes).getByRole('checkbox', {
                    name: 'Done: The key changes',
                })
            ).toBeChecked();
            await expect(
                within(notes).getByRole('link', { name: 'the liner notes' })
            ).toBeVisible();
        });

        await step(
            'Tab reaches the read-only notes, and no menu shows',
            async () => {
                await expect(notes).toHaveAttribute('aria-readonly', 'true');
                await userEvent.tab();
                await expect(notes).toHaveFocus();
                await expect(
                    canvas.queryByRole('toolbar', { name: 'Formatting' })
                ).not.toBeInTheDocument();
            }
        );
    },
});

// Public notes whose app keeps the value and refuses a hashtag, with a rule that says so.
function TaglessNotes({
    label,
}: Pick<ComponentProps<typeof TextField>, 'label'>) {
    const [notes, setNotes] = useState('Live at the harbour');

    return (
        <div className="w-96">
            <Field
                rules={[
                    {
                        text: 'Leave out hashtags.',
                        test: (value) => !value.includes('#'),
                    },
                ]}
            >
                <TextField
                    label={label}
                    format="markdown"
                    value={notes}
                    onValueChange={(next) => {
                        if (!next.includes('#')) setNotes(next);
                    }}
                />
                <Field.Rules show="all" />
            </Field>
        </div>
    );
}

// A draft from an older version of the app, which had no limit, with a button that loads it again.
function DraftNotes({
    label,
}: Pick<ComponentProps<typeof TextField>, 'label'>) {
    const saved = 'Two new songs, a demo and a live take';
    const [draft, setDraft] = useState(saved);

    return (
        <div className="grid w-96 gap-4">
            <TextField
                label={label}
                format="markdown"
                maxLength={20}
                end={<TextField.Count />}
                value={draft}
                onValueChange={setDraft}
            />
            <Button variant="secondary" onClick={() => setDraft(saved)}>
                Restore draft
            </Button>
        </div>
    );
}
