import { useState, type ReactNode } from 'react';
import { expect, spyOn, waitFor, within } from 'storybook/test';

import { BadgeCheck } from '@encore/icons';
import Button from '@encore/ui/Button';
import Text from '@encore/ui/Text';
import TextProvider from '@encore/ui/TextProvider';

import preview from '../.storybook/preview';
import { findScroller, NOUNS } from './shared';

const meta = preview.meta({
    title: 'Text',
    component: Text,
    args: {
        children: '_Hidden Track_',
        inline: false,
    },
    argTypes: {
        children: { control: 'text' },
        render: { control: false },
    },
});

type NounDemoProps = {
    children: ReactNode;
};

// A stand-in for the app, which gives its nouns to every Text and shows the route that a noun went to.
function NounDemo({ children }: NounDemoProps) {
    const [route, setRoute] = useState('/home');
    return (
        <TextProvider navigate={setRoute} nouns={NOUNS}>
            <div className="grid w-80 gap-3">
                {children}
                <Text render={<p />} role="status" className="text-subdued">
                    Route: {route}
                </Text>
            </div>
        </TextProvider>
    );
}

// The picture of a noun only decorates, so it has no name and no role.
function findPicture(element: HTMLElement) {
    return within(element).getByRole('presentation', { hidden: true });
}

/** Plain text is never parsed, so a name that looks like markdown stays as it is. */
export const Plain = meta.story({
    play: async ({ canvas, args }) => {
        const text = canvas.getByText(String(args.children));
        await expect(text.querySelector('em')).toBeNull();
    },
});

/** Text has no typography props, so an element and classes make a heading, with a verified mark at the text's size. */
export const ArtistHeading = meta.story({
    args: {
        render: <h2 />,
        className: 'text-x-large font-bold',
        children: (
            <>
                The Quiet Hours{' '}
                <BadgeCheck role="img" aria-label="Verified artist" />
            </>
        ),
    },
    play: async ({ canvas }) => {
        const heading = canvas.getByRole('heading', { level: 2 });
        await expect(heading).toHaveStyle({
            fontSize: '24px',
            fontWeight: '700',
        });
        const icon = canvas.getByLabelText('Verified artist');
        const fontSize = parseFloat(getComputedStyle(icon).fontSize);
        await expect(
            Math.abs(icon.getBoundingClientRect().height - fontSize)
        ).toBeLessThanOrEqual(1);
    },
});

/** A lyric preview stops at two lines, and assistive technology still gets every word. */
export const MaxLines = meta.story({
    args: {
        children:
            'Paper boats in the harbour, lights on the water, and we sail until the morning while the city falls asleep around us',
        maxLines: 2,
        className: 'w-72 text-subdued',
    },
    play: async ({ canvas, args }) => {
        const lyric = String(args.children);
        const text = canvas.getByText(lyric);
        await expect(text.scrollHeight).toBeGreaterThan(text.clientHeight);
        await expect(text).toHaveTextContent(lyric);
    },
});

/** Each Text finds its own direction, so a Hebrew lyric reads right to left on a left-to-right page. */
export const RightToLeft = meta.story({
    args: { children: 'שירים על המים בלילה', className: 'text-large' },
    play: async ({ canvas, args }) => {
        const text = canvas.getByText(String(args.children));
        await expect(text).toHaveAttribute('dir', 'auto');
        await expect(getComputedStyle(text).direction).toBe('rtl');
    },
});

/** An artist bio in markdown, with a heading, bold, italic, a list and a link that opens in a new tab. */
export const Markdown = meta.story({
    args: {
        format: 'markdown',
        children: `## About

**The Quiet Hours** make slow, warm songs about night drives and harbour towns.

- Debut album *Paper Satellites* out now
- Lyrics from [LRCLIB](https://lrclib.net)`,
        className: 'w-72',
    },
    play: async ({ canvas }) => {
        // The formatter loads lazily, and its first load can take 8 seconds when three browsers share a busy machine.
        const link = await canvas.findByRole(
            'link',
            { name: /LRCLIB/ },
            { timeout: 10000 }
        );
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(
            canvas.getByRole('heading', { name: 'About' })
        ).toBeInTheDocument();
        await expect(canvas.getByText('The Quiet Hours').tagName).toBe(
            'STRONG'
        );
        await expect(canvas.getAllByRole('listitem')).toHaveLength(2);
    },
});

/** A playlist description from the Spotify API, in HTML. Safe tags and links stay, and scripts and unsafe links go. */
export const Html = meta.story({
    args: {
        format: 'html',
        children:
            'New music every Friday.<br>Cover: <a href="https://open.spotify.com/artist/1">Ada Vale</a> &amp; friends.<script>document.title = "hacked"</script> <a href="javascript:alert(1)" onclick="alert(1)">Win a prize</a><img src="x" onerror="alert(1)">',
        className: 'w-72 text-subdued',
    },
    // The root has no role, so the story gives it a test id.
    render: (args) => <Text {...args} data-testid="description" />,
    play: async ({ canvas, step }) => {
        await step('A safe link stays a link', async () => {
            await expect(
                await canvas.findByRole(
                    'link',
                    { name: /Ada Vale/ },
                    { timeout: 10000 }
                )
            ).toHaveAttribute('href', 'https://open.spotify.com/artist/1');
        });

        await step('Scripts, handlers and unsafe links are gone', async () => {
            const text = canvas.getByTestId('description');
            await expect(
                text.querySelector('script, img, [onclick]')
            ).toBeNull();
            await expect(
                canvas.queryByRole('link', { name: 'Win a prize' })
            ).not.toBeInTheDocument();
            await expect(canvas.getByText(/Win a prize/)).toBeInTheDocument();
        });
    },
});

// A document takes the place of the children of meta.
export const Doc = meta.story({
    args: {
        doc: {
            type: 'doc',
            content: [
                {
                    type: 'paragraph',
                    content: [
                        { type: 'text', text: 'Lights on the ' },
                        {
                            type: 'text',
                            text: 'water',
                            marks: [{ type: 'italic' }],
                        },
                    ],
                },
            ],
        },
        children: undefined,
        format: undefined,
    },
    play: async ({ canvas }) => {
        await expect(
            (await canvas.findByText('water', {}, { timeout: 10000 })).tagName
        ).toBe('EM');
    },
});

/**
 * The name of a control keeps only inline formatting: a link becomes text, and blocks join into one line. It takes the
 * colour of the control around it.
 */
export const Inline = meta.story({
    args: {
        inline: true,
        format: 'markdown',
        children:
            'Follow **Daft Punk**\n\non [Spotify](https://open.spotify.com)',
    },
    render: (args) => (
        <div data-testid="control" className="text-accent">
            <Text {...args} />
        </div>
    ),
    play: async ({ canvas }) => {
        // The formatter loads lazily, and the bold text shows that it has.
        const bold = await canvas.findByText(
            'Daft Punk',
            { selector: 'strong' },
            { timeout: 10000 }
        );
        const control = canvas.getByTestId('control');
        const text = control.firstElementChild as HTMLElement;
        await expect(text).toHaveTextContent('Follow Daft Punk on Spotify');
        await expect(text.tagName).toBe('SPAN');
        await expect(text.querySelector('p, div')).toBeNull();
        await expect(canvas.queryByRole('link')).not.toBeInTheDocument();
        await waitFor(() =>
            expect(getComputedStyle(bold).color).toBe(
                getComputedStyle(control).color
            )
        );
    },
});

/**
 * The worst case: every format at once, in four scripts and both directions, with emoji, combining marks and a word
 * that never breaks, in a narrow box. Nothing may spill out of the box.
 */
export const EverythingAtOnce = meta.story({
    args: {
        format: 'markdown',
        children: `## Ünïcödé · 歌词 · كلمات · מילים

**Bold _and italic_ together**, ~~struck~~, \`inline code\`, and [a link with a name so long that it has to wrap](https://lrclib.net/search?q=the+quiet+hours+paper+satellites+northern+static+remix).

Taumatawhakatangihangakoauauotamateaturipukakapikimaungahoronukupokaiwhenuakitanatahu is one word.

The chorus goes שירים על המים בלילה, then ليلة في الميناء, then 港の夜 before it ends.

👩‍👩‍👧‍👦 🏳️‍🌈 🧑🏽‍🚀 and Z̷̢a̶͙l̸̨g̵̣o̷͚ t̵̜e̴̙x̸̹t̶̲

1. A list item with **bold**
   - a nested item with \`code\`
   - a nested item with a [link](https://lrclib.net)
2. Another item

> A quote long enough to wrap, with *emphasis* and ~~a strike~~ inside it.

\`\`\`
encore play --playlist "Paper Satellites" --shuffle --from-track 4
\`\`\``,
        className: 'w-64',
    },
    // The root has no role, so the story gives it a test id.
    render: (args) => <Text {...args} data-testid="everything" />,
    play: async ({ canvas, step }) => {
        // The formatter loads lazily, and its first load can take 8 seconds when three browsers share a busy machine.
        const link = await canvas.findByRole(
            'link',
            { name: /a name so long/ },
            { timeout: 10000 }
        );

        await step('Every block renders', async () => {
            await expect(link).toHaveAttribute('target', '_blank');
            await expect(
                canvas.getByRole('heading', { level: 2 })
            ).toBeVisible();
            await expect(canvas.getAllByRole('listitem')).toHaveLength(4);
            await expect(canvas.getByRole('blockquote')).toBeVisible();
        });

        await step(
            'A long code line scrolls under the library bar',
            async () => {
                const code = canvas.getByText(/encore play --playlist/);
                // A ScrollArea hides the browser's bar, so its viewport has no bar width.
                await expect(
                    getComputedStyle(findScroller(code)).scrollbarWidth
                ).toBe('none');
            }
        );

        await step(
            'The text is no longer busy once it is formatted',
            async () => {
                const text = canvas.getByTestId('everything');
                await expect(
                    text.querySelector('[aria-busy="true"]')
                ).toBeNull();
            }
        );

        await step('Nothing spills out of the box', async () => {
            const text = canvas.getByTestId('everything');
            await expect(text.scrollWidth).toBeLessThanOrEqual(
                text.clientWidth + 1
            );
        });
    },
});

/**
 * A note with a code block: the file name and the language sit above the code, the code has syntax colours, and a
 * button copies it.
 */
export const CodeSnippet = meta.story({
    args: {
        format: 'markdown',
        children: `The lyrics show a little early, so they land on the beat:

\`\`\`ts title="sync.ts"
const offset = 250;
export function syncLine(time: number): number {
    return time - offset;
}
\`\`\`

Then start it:

\`\`\`
pnpm dev
\`\`\``,
        className: 'w-80',
    },
    play: async ({ canvas, step, userEvent }) => {
        // The formatter loads lazily, and its first load can take 8 seconds when three browsers share a busy machine.
        const title = await canvas.findByText(
            'sync.ts',
            {},
            { timeout: 10000 }
        );

        await step(
            'The file name and the language show in one small row',
            async () => {
                await expect(title).toBeVisible();
                await expect(canvas.getByText('TypeScript')).toBeVisible();
                const header = title.parentElement!;
                await expect(
                    header.getBoundingClientRect().height
                ).toBeLessThanOrEqual(28);
            }
        );

        await step(
            'A block with no name has its copy button beside its first line',
            async () => {
                const line = canvas
                    .getByText('pnpm dev')
                    .getBoundingClientRect();
                const copy = canvas
                    .getAllByRole('button', { name: 'Copy code' })[1]!
                    .getBoundingClientRect();
                const middle = (box: DOMRect) => box.top + box.height / 2;
                await expect(
                    Math.abs(middle(copy) - middle(line))
                ).toBeLessThanOrEqual(2);
                await expect(copy.left).toBeGreaterThan(line.right);
            }
        );

        await step('A keyword has a colour of its own', async () => {
            const keyword = canvas.getByText('return');
            const code = keyword.closest('code');
            await expect(code).not.toBeNull();
            await expect(getComputedStyle(keyword).color).not.toBe(
                getComputedStyle(code!).color
            );
        });

        await step('The copy button copies the code', async () => {
            const writeText = spyOn(
                navigator.clipboard,
                'writeText'
            ).mockResolvedValue(undefined);
            await userEvent.click(
                canvas.getAllByRole('button', { name: 'Copy code' })[0]!
            );
            await expect(writeText).toHaveBeenCalledWith(
                expect.stringContaining('return time - offset;')
            );
            await expect(
                await canvas.findByRole('button', { name: 'Copied' })
            ).toBeVisible();
        });
    },
});

/**
 * The app gives Text its nouns, and each one shows its picture and links to its page: an artist in a circle, an album
 * in a square and a playlist with its icon. A place has no page, so it shows only its icon.
 */
export const Nouns = meta.story({
    args: {
        render: <p />,
        children:
            "Lumen Fields recorded Glass Harbour in Harbour Town, and it opens the Night Drive playlist. Ada Vale's remix closes it.",
    },
    render: (args) => (
        <NounDemo>
            <Text {...args} />
        </NounDemo>
    ),
    play: async ({ canvas, userEvent, step }) => {
        const artist = canvas.getByRole('link', { name: 'Lumen Fields' });

        await step('A noun with a page links to it', async () => {
            await userEvent.click(artist);
            await expect(canvas.getByRole('status')).toHaveTextContent(
                'Route: /artist/lumen-fields'
            );
            await expect(
                canvas.getByRole('link', { name: 'Night Drive' })
            ).toBeVisible();
        });

        await step('A possessive still matches its noun', async () => {
            await expect(
                canvas.getByRole('link', { name: 'Ada Vale' })
            ).toBeVisible();
        });

        await step('A noun without a page is only words', async () => {
            await expect(
                canvas.queryByRole('link', { name: 'Harbour Town' })
            ).not.toBeInTheDocument();
            // The first word and the rest are separate nodes, so the match reads the whole text of the element.
            await expect(
                canvas.getByText(
                    (_, element) => element?.textContent === 'Harbour Town'
                )
            ).toBeVisible();
        });

        await step('An artist is a circle and an album a square', async () => {
            const circle = findPicture(artist);
            const square = findPicture(
                canvas.getByRole('link', { name: 'Glass Harbour' })
            );
            const half = circle.getBoundingClientRect().width / 2;
            await expect(
                parseFloat(getComputedStyle(circle).borderTopLeftRadius)
            ).toBeGreaterThanOrEqual(half);
            await expect(
                parseFloat(getComputedStyle(square).borderTopLeftRadius)
            ).toBeLessThan(half);
        });
    },
});

/** The name of a button shows a noun's picture but never links, because a control holds no link. */
export const NounInButton = meta.story({
    args: { children: 'Play Glass Harbour' },
    render: (args) => (
        <NounDemo>
            <Button>{args.children}</Button>
        </NounDemo>
    ),
    play: async ({ canvas, args }) => {
        const button = canvas.getByRole('button', {
            name: String(args.children),
        });
        await expect(within(button).queryByRole('link')).toBeNull();
        await expect(findPicture(button)).toBeVisible();
    },
});

/** Formatted text gets nouns from the same code as plain text, and the words of a link stay as they are. */
export const NounsInMarkdown = meta.story({
    args: {
        format: 'markdown',
        children:
            '**Glass Harbour** is the first album by Lumen Fields. Read its lyrics on [Lumen Fields at LRCLIB](https://lrclib.net).',
    },
    render: (args) => (
        <NounDemo>
            <Text {...args} />
        </NounDemo>
    ),
    play: async ({ canvas, step }) => {
        // The formatter loads lazily, and its first load can take 8 seconds when three browsers share a busy machine.
        const album = await canvas.findByRole(
            'link',
            { name: 'Glass Harbour' },
            { timeout: 10000 }
        );

        await step('A noun in bold text links to its page', async () => {
            await expect(album).toHaveAttribute('href', '/album/glass-harbour');
            await expect(
                canvas.getByRole('link', { name: 'Lumen Fields' })
            ).toBeVisible();
        });

        await step('A noun inside a link stays as words', async () => {
            const lyrics = canvas.getByRole('link', {
                name: /Lumen Fields at LRCLIB/,
            });
            await expect(within(lyrics).queryByRole('link')).toBeNull();
            await expect(
                within(lyrics).queryByRole('presentation', { hidden: true })
            ).toBeNull();
        });
    },
});
