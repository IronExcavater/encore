import { useRef, useState } from 'react';
import { expect } from 'storybook/test';

import Button from '@encore/ui/Button';
import ShortcutScope, {
    useShortcut,
    type ShortcutOptions,
} from '@encore/ui/ShortcutScope';
import Text from '@encore/ui/Text';
import TextField from '@encore/ui/TextField';

import preview from '../../.storybook/preview';

type ShortcutProps = ShortcutOptions & {
    keys: string;
    onPress: () => void;
};

/** Registers one shortcut in the scope around it. */
function Shortcut({ keys, onPress, ...options }: ShortcutProps) {
    useShortcut(keys, onPress, options);
    return null;
}

/** A playlist page with a lyrics editor in it. The page and the editor each save with `mod+s`. */
function PlaylistPage() {
    const [status, setStatus] = useState('No changes');
    const searchRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

    return (
        <ShortcutScope className="grid w-96 gap-3">
            <Shortcut keys="/" onPress={() => searchRef.current?.focus()} />
            <Shortcut
                keys="mod+s"
                onPress={() => setStatus('Saved the playlist')}
            />
            <TextField ref={searchRef} label="Search" />
            <ShortcutScope className="grid gap-2">
                <Shortcut
                    keys="mod+s"
                    inFields
                    onPress={() => setStatus('Saved the lyrics')}
                />
                <TextField label="Lyrics" multiline />
            </ShortcutScope>
            <Button>Play</Button>
            <Text render={<p role="status" />}>{status}</Text>
        </ShortcutScope>
    );
}

const meta = preview.meta({
    component: ShortcutScope,
    render: () => <PlaylistPage />,
});

/**
 * The page saves the playlist with `mod+s` and moves to Search with `/`. The lyrics editor has a scope of its own, so
 * there `mod+s` saves the lyrics, even while a person types.
 */
export const NestedScopes = meta.story({
    play: async ({ canvas, userEvent, step }) => {
        const mod = /mac|iphone|ipad/i.test(navigator.platform)
            ? 'Meta'
            : 'Control';
        const search = canvas.getByRole('textbox', { name: 'Search' });
        const lyrics = canvas.getByRole('textbox', { name: 'Lyrics' });
        const play = canvas.getByRole('button', { name: 'Play' });
        const status = canvas.getByRole('status');

        await step('A slash moves focus to Search', async () => {
            await userEvent.click(play);
            await userEvent.keyboard('/');
            await expect(search).toHaveFocus();
            await expect(search).toHaveValue('');
        });

        await step('A slash in Search is typed', async () => {
            await userEvent.keyboard('/');
            await expect(search).toHaveValue('/');
        });

        await step(
            'The page waits while a person types in Search',
            async () => {
                await userEvent.keyboard(`{${mod}>}s{/${mod}}`);
                await expect(status).toHaveTextContent('No changes');
            }
        );

        await step(
            'The editor saves the lyrics while a person types',
            async () => {
                await userEvent.click(lyrics);
                await userEvent.keyboard(`{${mod}>}s{/${mod}}`);
                await expect(status).toHaveTextContent('Saved the lyrics');
            }
        );

        await step(
            'Outside the editor, the page saves the playlist',
            async () => {
                await userEvent.click(play);
                await userEvent.keyboard(`{${mod}>}s{/${mod}}`);
                await expect(status).toHaveTextContent('Saved the playlist');
            }
        );
    },
});
