import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';

import Button from '@encore/ui/Button';
import Text from '@encore/ui/Text';
import ToastProvider, { useToast } from '@encore/ui/ToastProvider';

import preview from '../../.storybook/preview';

/** The actions of a playlist page, each with the toast that reports it. */
function PlaylistActions() {
    const toast = useToast();
    const [inPlaylist, setInPlaylist] = useState(false);
    const [syncs, setSyncs] = useState(0);

    const copyLink = () => toast.add({ id: 'link', title: 'Link copied' });
    const addSong = () => {
        setInPlaylist(true);
        toast.add({
            title: 'Added to Night Drives',
            tone: 'positive',
            action: { label: 'Undo', onClick: () => setInPlaylist(false) },
        });
    };
    const saveLyrics = () =>
        void toast.promise(new Promise((resolve) => setTimeout(resolve, 500)), {
            pending: { title: 'Saving lyrics…' },
            positive: { title: 'Lyrics saved' },
            negative: { title: 'Couldn’t save the lyrics' },
        });
    const syncLibrary = () => {
        setSyncs((count) => count + 1);
        toast.add({
            id: 'sync',
            title: 'Couldn’t sync your library',
            description: 'The connection timed out.',
            tone: 'negative',
            timeout: 0,
            action: {
                label: 'Retry',
                onClick: () => setSyncs((count) => count + 1),
            },
        });
    };

    return (
        <div className="grid w-80 gap-3">
            <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={copyLink}>
                    Copy link
                </Button>
                <Button variant="secondary" onClick={addSong}>
                    Add to playlist
                </Button>
                <Button variant="secondary" onClick={saveLyrics}>
                    Save lyrics
                </Button>
                <Button variant="secondary" onClick={syncLibrary}>
                    Sync library
                </Button>
            </div>
            <Text className="text-subdued">
                {inPlaylist ? 'In Night Drives' : 'Not in a playlist'} · {syncs}{' '}
                syncs
            </Text>
        </div>
    );
}

const meta = preview.meta({
    component: ToastProvider,
    args: {
        limit: 3,
        timeout: 5000,
        label: 'Notifications',
        closeLabel: 'Close',
    },
    render: (args) => (
        <ToastProvider {...args}>
            <PlaylistActions />
        </ToastProvider>
    ),
});

/**
 * A playlist page that reports each action with a toast: a plain message, a success that a person can undo, saving
 * that ends in its result, and an error with a retry.
 */
export const PlaylistPage = meta.story({
    play: async ({ args, canvas, canvasElement, userEvent, step }) => {
        const page = within(canvasElement.ownerDocument.body);
        const press = (name: string) =>
            userEvent.click(canvas.getByRole('button', { name }));

        await step('A toast with the same id shows once', async () => {
            await press('Copy link');
            await press('Copy link');
            await page.findByRole('dialog', { name: 'Link copied' });
            await expect(
                page.getAllByRole('dialog', { name: 'Link copied' })
            ).toHaveLength(1);
        });

        await step(
            'The action undoes the work and closes the toast',
            async () => {
                await press('Add to playlist');
                await expect(canvas.getByText(/In Night Drives/)).toBeVisible();
                const added = await page.findByRole('dialog', {
                    name: 'Added to Night Drives',
                });
                await userEvent.click(
                    within(added).getByRole('button', { name: 'Undo' })
                );
                await expect(
                    canvas.getByText(/Not in a playlist/)
                ).toBeVisible();
                await waitFor(() =>
                    expect(
                        page.queryByRole('dialog', {
                            name: 'Added to Night Drives',
                        })
                    ).toBeNull()
                );
            }
        );

        await step('A pending toast changes to its result', async () => {
            await press('Save lyrics');
            await page.findByRole('dialog', { name: 'Saving lyrics…' });
            await page.findByRole('dialog', { name: 'Lyrics saved' });
            await expect(
                page.queryByRole('dialog', { name: 'Saving lyrics…' })
            ).toBeNull();
        });

        await step('An error interrupts a screen reader at once', async () => {
            await press('Sync library');
            await expect(await page.findByRole('alert')).toHaveTextContent(
                'Couldn’t sync your library'
            );
        });

        await step(
            'F6 reaches the error, and its retry closes it',
            async () => {
                await userEvent.keyboard('{F6}');
                await expect(
                    page.getByRole('region', { name: args.label })
                ).toHaveFocus();
                // Base UI shows an error toast to a screen reader once focus is in the region.
                const error = await page.findByRole('alertdialog', {
                    name: 'Couldn’t sync your library',
                });
                await userEvent.click(
                    within(error).getByRole('button', { name: 'Retry' })
                );
                await expect(canvas.getByText(/2 syncs/)).toBeVisible();
                await waitFor(() =>
                    expect(
                        page.queryByRole('alertdialog', {
                            name: 'Couldn’t sync your library',
                        })
                    ).toBeNull()
                );
            }
        );

        await step('Escape closes the toast that has focus', async () => {
            await press('Copy link');
            await page.findByRole('dialog', { name: 'Link copied' });
            await userEvent.keyboard('{F6}');
            await userEvent.tab();
            const focused = canvasElement.ownerDocument.activeElement;
            await expect(focused).toHaveAttribute('role', 'dialog');
            await userEvent.keyboard('{Escape}');
            await waitFor(() => expect(focused).not.toBeInTheDocument());
        });
    },
});
