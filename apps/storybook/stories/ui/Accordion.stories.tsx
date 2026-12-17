import { useState } from 'react';
import { expect, fn, waitFor } from 'storybook/test';

import Accordion, { type AccordionProps } from '@encore/ui/Accordion';
import AccordionItem from '@encore/ui/AccordionItem';
import Button from '@encore/ui/Button';
import Link from '@encore/ui/Link';
import Switch from '@encore/ui/Switch';
import Text from '@encore/ui/Text';

import preview from '../../.storybook/preview';

/** The settings of the app in sections, with one button that opens or closes all of them. */
function SettingsSections({
    disabled,
    onValueChange,
}: Pick<AccordionProps<unknown>, 'disabled' | 'onValueChange'>) {
    const [open, setOpen] = useState<string[]>([]);
    const sections = ['playback', 'lyrics', 'account'];
    const isAllOpen = open.length === sections.length;
    return (
        <section aria-labelledby="settings-heading" className="w-80">
            <div className="flex items-center justify-between">
                <Text
                    render={<h2 id="settings-heading" />}
                    className="text-large font-bold"
                >
                    Settings
                </Text>
                <Button
                    variant="tertiary"
                    size="small"
                    aria-expanded={isAllOpen}
                    onClick={() => setOpen(isAllOpen ? [] : sections)}
                >
                    {isAllOpen ? 'Collapse all' : 'Expand all'}
                </Button>
            </div>
            <Accordion
                disabled={disabled}
                value={open}
                onValueChange={(value, details) => {
                    setOpen(value);
                    onValueChange?.(value, details);
                }}
            >
                <AccordionItem value="playback" label="Playback">
                    <Switch label="Crossfade songs" />
                </AccordionItem>
                <AccordionItem value="lyrics" label="Lyrics">
                    <Switch label="Show lyrics when a song starts" />
                </AccordionItem>
                <AccordionItem value="account" label="Account">
                    <Text render={<p />} className="text-subdued">
                        Signed in as Ada Vale.
                    </Text>
                </AccordionItem>
            </Accordion>
        </section>
    );
}

const meta = preview.meta({
    component: Accordion,
    args: {
        disabled: false,
        onValueChange: fn(),
    },
    argTypes: {
        value: { control: false },
        defaultValue: { control: false },
    },
});

/**
 * The details of a song. Each section opens on its own, so a person can read the credits beside the story of the
 * song. The content of a closed section stays in the page, so find in page reaches it.
 */
export const SongDetails = meta.story({
    render: (args) => (
        <Accordion
            {...args}
            aria-label="About Paper Satellites"
            className="w-80"
        >
            <AccordionItem value="story" label="The story">
                <Text render={<p />} className="text-subdued">
                    Written on a night train from Oslo, after the band missed
                    the last ferry home.
                </Text>
            </AccordionItem>
            <AccordionItem value="credits" label="Credits">
                <Text render={<p />} className="text-subdued">
                    Written by <Link href="#lumen-fields">Lumen Fields</Link>{' '}
                    and Ada Vale.
                </Text>
            </AccordionItem>
            <AccordionItem value="lyrics" label="Lyrics">
                <Text render={<p />} className="text-subdued">
                    Synced lyrics from{' '}
                    <Link href="https://lrclib.net">LRCLIB</Link>.
                </Text>
            </AccordionItem>
        </Accordion>
    ),
    play: async ({ args, canvas, userEvent, step }) => {
        const story = canvas.getByRole('button', { name: 'The story' });
        const credits = canvas.getByRole('button', { name: 'Credits' });

        await step('Each section has a heading', async () => {
            await expect(
                canvas.getByRole('heading', { level: 3, name: 'Credits' })
            ).toBeVisible();
        });

        await step('A closed section hides its content', async () => {
            await expect(credits).toHaveAttribute('aria-expanded', 'false');
            await expect(
                canvas.getByRole('link', { name: 'Lumen Fields', hidden: true })
            ).not.toBeVisible();
        });

        await step('A click opens a section', async () => {
            await userEvent.click(credits);
            await expect(credits).toHaveAttribute('aria-expanded', 'true');
            await waitFor(() =>
                expect(
                    canvas.getByRole('link', { name: 'Lumen Fields' })
                ).toBeVisible()
            );
            await expect(args.onValueChange).toHaveBeenLastCalledWith(
                ['credits'],
                expect.anything()
            );
        });

        await step('Another section opens beside it', async () => {
            await userEvent.click(story);
            await expect(story).toHaveAttribute('aria-expanded', 'true');
            await expect(credits).toHaveAttribute('aria-expanded', 'true');
        });

        await step('Enter and Space close and open a section', async () => {
            credits.focus();
            await userEvent.keyboard('{Enter}');
            await expect(credits).toHaveAttribute('aria-expanded', 'false');
            await userEvent.keyboard(' ');
            await expect(credits).toHaveAttribute('aria-expanded', 'true');
        });

        await step('Tab goes from a heading to the open content', async () => {
            await userEvent.tab();
            await expect(
                canvas.getByRole('link', { name: 'Lumen Fields' })
            ).toHaveFocus();
            await userEvent.tab();
            await expect(
                canvas.getByRole('button', { name: 'Lyrics' })
            ).toHaveFocus();
        });
    },
});

/** A help page where one answer shows at a time, so the questions stay close together. */
export const OneAtATime = meta.story({
    args: {
        multiple: false,
    },
    render: (args) => (
        <Accordion {...args} aria-label="Help" className="w-80">
            <AccordionItem value="sync" label="Why are the lyrics late?">
                <Text render={<p />} className="text-subdued">
                    Open the lyrics menu and move them earlier, in steps of a
                    tenth of a second.
                </Text>
            </AccordionItem>
            <AccordionItem value="missing" label="Why are there no lyrics?">
                <Text render={<p />} className="text-subdued">
                    Nobody has written them yet. You can write them yourself.
                </Text>
            </AccordionItem>
        </Accordion>
    ),
    play: async ({ canvas, userEvent }) => {
        const late = canvas.getByRole('button', {
            name: 'Why are the lyrics late?',
        });
        const missing = canvas.getByRole('button', {
            name: 'Why are there no lyrics?',
        });
        await userEvent.click(late);
        await expect(late).toHaveAttribute('aria-expanded', 'true');
        await userEvent.click(missing);
        await expect(missing).toHaveAttribute('aria-expanded', 'true');
        await expect(late).toHaveAttribute('aria-expanded', 'false');
    },
});

/**
 * The settings sections with a button that opens or closes all of them. The parent owns the open sections, and the
 * button says whether all of them are open.
 */
export const ExpandAll = meta.story({
    render: (args) => <SettingsSections {...args} />,
    play: async ({ canvas, userEvent, step }) => {
        const all = canvas.getByRole('button', { name: 'Expand all' });
        const sections = ['Playback', 'Lyrics', 'Account'].map((name) =>
            canvas.getByRole('button', { name })
        );

        await step('Expand all opens every section', async () => {
            await userEvent.click(all);
            for (const section of sections) {
                await expect(section).toHaveAttribute('aria-expanded', 'true');
            }
            await expect(all).toHaveAttribute('aria-expanded', 'true');
            await expect(all).toHaveTextContent('Collapse all');
        });

        await step('Closing one section turns the button back', async () => {
            await userEvent.click(sections[0]!);
            await expect(all).toHaveAttribute('aria-expanded', 'false');
            await expect(all).toHaveTextContent('Expand all');
        });
    },
});
