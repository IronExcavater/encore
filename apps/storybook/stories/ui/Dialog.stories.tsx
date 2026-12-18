import { useRef, useState } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

import { Ellipsis, ImagePlus, Trash2, X } from '@encore/icons';
import Button from '@encore/ui/Button';
import Dialog, { type DialogProps } from '@encore/ui/Dialog';
import Form from '@encore/ui/Form';
import Menu from '@encore/ui/Menu';
import MenuRow from '@encore/ui/MenuRow';
import TextField from '@encore/ui/TextField';

import preview from '../../.storybook/preview';
import { findScroller } from './shared';

// The form closes the dialog on a submit, so the dialog is open only while the details are not saved.
function EditDetailsDialog(args: DialogProps) {
    const [open, setOpen] = useState(false);
    const name = useRef<HTMLInputElement>(null);

    return (
        <Dialog
            {...args}
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                args.onOpenChange?.(next);
            }}
            // The name is what a person came to change, so focus starts there.
            initialFocus={name}
        >
            <div className="flex items-center justify-between gap-2">
                <Dialog.Title>Edit details</Dialog.Title>
                <div className="flex gap-1">
                    <Menu
                        trigger={
                            <Button
                                variant="tertiary"
                                icon={<Ellipsis />}
                                aria-label="Photo options"
                            />
                        }
                        align="end"
                    >
                        <MenuRow icon={<ImagePlus />}>Change photo</MenuRow>
                        <MenuRow icon={<Trash2 />} tone="negative">
                            Remove photo
                        </MenuRow>
                    </Menu>
                    <Dialog.Close>
                        <Button
                            variant="tertiary"
                            icon={<X />}
                            aria-label="Close"
                        />
                    </Dialog.Close>
                </div>
            </div>
            <Form
                className="grid gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    setOpen(false);
                }}
            >
                <TextField
                    ref={name}
                    label="Name"
                    defaultValue="Road trip"
                    required
                />
                <TextField
                    label="Description"
                    placeholder="Add an optional description"
                    multiline
                />
                <Button
                    type="submit"
                    variant="primary"
                    tone="accent"
                    className="justify-self-end"
                >
                    Save
                </Button>
            </Form>
        </Dialog>
    );
}

const meta = preview.meta({
    title: 'Dialog',
    component: Dialog,
    args: {
        alert: false,
        size: 'auto',
        defaultOpen: false,
        onOpenChange: fn(),
        trigger: <Button>Delete playlist</Button>,
        children: (
            <>
                <Dialog.Title>Delete from Your Library?</Dialog.Title>
                <Dialog.Description>
                    This will delete Road trip from Your Library.
                </Dialog.Description>
                <div className="flex justify-end gap-2">
                    <Dialog.Close>
                        <Button variant="tertiary">Cancel</Button>
                    </Dialog.Close>
                    <Dialog.Close>
                        <Button variant="primary" tone="accent">
                            Delete
                        </Button>
                    </Dialog.Close>
                </div>
            </>
        ),
    },
    argTypes: {
        trigger: { control: false },
        children: { control: false },
    },
});

/**
 * An alert asks before a delete. Focus starts on Cancel, the safe choice, and stays in the dialog. A press outside
 * doesn't close it, Escape does, and focus goes back to the button that opened it.
 */
export const DeletePlaylist = meta.story({
    args: { alert: true },
    play: async ({ canvas, canvasElement, userEvent, args, step }) => {
        // The dialog is in a portal outside the canvas.
        const page = within(canvasElement.ownerDocument.body);
        const trigger = canvas.getByRole('button', { name: 'Delete playlist' });

        await step('Enter opens an alert, named by its title', async () => {
            await userEvent.tab();
            await userEvent.keyboard('{Enter}');
            const dialog = await page.findByRole('alertdialog');
            await expect(dialog).toHaveAccessibleName(
                'Delete from Your Library?'
            );
            await expect(dialog).toHaveAccessibleDescription(
                'This will delete Road trip from Your Library.'
            );
        });

        await step(
            'Focus starts on Cancel and stays in the dialog',
            async () => {
                const cancel = page.getByRole('button', { name: 'Cancel' });
                await waitFor(() => expect(cancel).toHaveFocus());
                await userEvent.tab();
                await expect(
                    page.getByRole('button', { name: 'Delete' })
                ).toHaveFocus();
                await userEvent.tab();
                await waitFor(() => expect(cancel).toHaveFocus());
            }
        );

        await step('A press outside leaves it open', async () => {
            await userEvent.click(canvasElement.ownerDocument.body);
            await userEvent.tab();
            await expect(page.getByRole('alertdialog')).toBeVisible();
            await expect(args.onOpenChange).not.toHaveBeenCalledWith(false);
        });

        await step('Escape closes it and focus goes back', async () => {
            await userEvent.keyboard('{Escape}');
            await waitFor(() =>
                expect(page.queryByRole('alertdialog')).not.toBeInTheDocument()
            );
            await waitFor(() => expect(trigger).toHaveFocus());
        });

        await step('Delete closes it too', async () => {
            await userEvent.keyboard('{Enter}');
            await userEvent.click(
                await page.findByRole('button', { name: 'Delete' })
            );
            await waitFor(() =>
                expect(page.queryByRole('alertdialog')).not.toBeInTheDocument()
            );
            await expect(args.onOpenChange).toHaveBeenLastCalledWith(false);
        });
    },
});

/** A full dialog covers the surface, like a page of its own. Focus starts on the name, and a submit saves and closes it. */
export const EditDetails = meta.story({
    args: {
        size: 'full',
        trigger: <Button>Edit details</Button>,
    },
    render: (args) => <EditDetailsDialog {...args} />,
    play: async ({ canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);

        await step('A click opens it over the whole surface', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Edit details' })
            );
            const dialog = await page.findByRole('dialog', {
                name: 'Edit details',
            });
            await waitFor(() =>
                expect(
                    Math.abs(dialog.getBoundingClientRect().width - innerWidth)
                ).toBeLessThanOrEqual(1)
            );
        });

        await step('Focus starts on the name', async () => {
            await waitFor(() =>
                expect(
                    page.getByRole('textbox', { name: 'Name' })
                ).toHaveFocus()
            );
        });

        await step('A menu in the dialog opens above it', async () => {
            await userEvent.click(
                page.getByRole('button', { name: 'Photo options' })
            );
            const row = await page.findByRole('menuitem', {
                name: 'Remove photo',
            });
            // A person can press the row only when nothing covers its middle.
            await waitFor(() => {
                const { left, top, width, height } =
                    row.getBoundingClientRect();
                const hit = canvasElement.ownerDocument.elementFromPoint(
                    left + width / 2,
                    top + height / 2
                );
                expect(row.contains(hit)).toBe(true);
            });
            // Escape closes the menu first, and the dialog stays open.
            await userEvent.keyboard('{Escape}');
            await waitFor(() =>
                expect(page.queryByRole('menu')).not.toBeInTheDocument()
            );
            await expect(
                page.getByRole('dialog', { name: 'Edit details' })
            ).toBeVisible();
        });

        await step('A submit saves and closes it', async () => {
            await userEvent.click(page.getByRole('button', { name: 'Save' }));
            await waitFor(() =>
                expect(page.queryByRole('dialog')).not.toBeInTheDocument()
            );
        });

        await step('The close button closes it too', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Edit details' })
            );
            await userEvent.click(
                await page.findByRole('button', { name: 'Close' })
            );
            await waitFor(() =>
                expect(page.queryByRole('dialog')).not.toBeInTheDocument()
            );
        });
    },
});

/** The app opens a dialog with no trigger, like after a sign-out it didn't expect. Its one button closes it. */
export const SignedOut = meta.story({
    args: {
        alert: true,
        defaultOpen: true,
        trigger: undefined,
        children: (
            <>
                <Dialog.Title>You&apos;ve been signed out</Dialog.Title>
                <Dialog.Description>
                    Sign in again to keep your lyrics in sync.
                </Dialog.Description>
                <Dialog.Close>
                    <Button
                        variant="primary"
                        tone="accent"
                        className="justify-self-end"
                    >
                        Sign in
                    </Button>
                </Dialog.Close>
            </>
        ),
    },
    play: async ({ canvasElement, userEvent }) => {
        const page = within(canvasElement.ownerDocument.body);
        const dialog = await page.findByRole('alertdialog', {
            name: "You've been signed out",
        });
        await waitFor(() =>
            expect(
                within(dialog).getByRole('button', { name: 'Sign in' })
            ).toHaveFocus()
        );
        await userEvent.keyboard('{Enter}');
        await waitFor(() =>
            expect(page.queryByRole('alertdialog')).not.toBeInTheDocument()
        );
    },
});

/** Release notes longer than the surface scroll under the library's own bar, and the button at the end comes into view. */
export const ReleaseNotes = meta.story({
    args: {
        defaultOpen: true,
        trigger: undefined,
        children: (
            <>
                <Dialog.Title>What&apos;s new in Encore</Dialog.Title>
                {Array.from({ length: 24 }, (_, index) => (
                    <Dialog.Description key={index}>
                        Lyrics now follow the song on every device, and the
                        queue keeps its place after a restart.
                    </Dialog.Description>
                ))}
                <Dialog.Close>
                    <Button className="justify-self-end">Got it</Button>
                </Dialog.Close>
            </>
        ),
    },
    play: async ({ canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const dialog = await page.findByRole('dialog', {
            name: "What's new in Encore",
        });

        await step('The dialog scrolls under the library bar', async () => {
            // A ScrollArea hides the browser's bar, so its viewport has no bar width.
            await expect(
                getComputedStyle(findScroller(dialog)).scrollbarWidth
            ).toBe('none');
        });

        await step(
            'Focus on the last button scrolls it into view',
            async () => {
                const button = within(dialog).getByRole('button', {
                    name: 'Got it',
                });
                await userEvent.tab();
                await waitFor(() => expect(button).toHaveFocus());
                await waitFor(() =>
                    expect(
                        button.getBoundingClientRect().bottom
                    ).toBeLessThanOrEqual(innerHeight + 1)
                );
            }
        );
    },
});
