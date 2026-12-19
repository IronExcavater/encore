import { describe, expect, it } from 'vitest';
import {
    flattenDoc,
    parseHtml,
    parseMarkdown,
    removeUnsafeLinks,
    serializeMarkdown,
} from './markup';
import { stripDoc } from './plain';

// The marks of each text node in a document, in order.
function marksOf(doc: ReturnType<typeof parseMarkdown>) {
    const marks: string[] = [];
    const visit = (node: typeof doc) => {
        for (const mark of node.marks ?? []) {
            marks.push(
                `${mark.type}${mark.attrs?.href ? `:${mark.attrs.href}` : ''}`
            );
        }
        node.content?.forEach(visit);
    };
    visit(doc);
    return marks;
}

describe('parseMarkdown', () => {
    it('turns markdown into formatted text', () => {
        const doc = parseMarkdown('Out **now** on _vinyl_');
        expect(marksOf(doc)).toEqual(['bold', 'italic']);
    });

    it('keeps a safe link', () => {
        const doc = parseMarkdown('[LRCLIB](https://lrclib.net)');
        expect(marksOf(doc)).toEqual(['link:https://lrclib.net']);
    });
});

describe('parseHtml', () => {
    it('drops scripts, event handlers and unsafe links', () => {
        const doc = parseHtml(
            '<p>Hi<script>alert(1)</script> <a href="javascript:alert(1)" onclick="steal()">there</a></p><img src="x" onerror="alert(1)">'
        );
        expect(JSON.stringify(doc)).not.toMatch(
            /script|onclick|onerror|javascript/
        );
        expect(marksOf(doc)).toEqual([]);
    });

    it('keeps the formatting of a playlist description', () => {
        const doc = parseHtml(
            'New music every Friday. Cover: <a href="https://open.spotify.com/artist/1">Ada Vale</a>'
        );
        expect(marksOf(doc)).toEqual([
            'link:https://open.spotify.com/artist/1',
        ]);
    });

    it('drops an app link when the app allows no schemes', () => {
        const doc = parseHtml('<a href="music:track:6rqhFgbb">One take</a>');
        expect(marksOf(doc)).toEqual([]);
    });

    it('keeps an app link whose scheme the app allows', () => {
        const doc = parseHtml('<a href="music:track:6rqhFgbb">One take</a>', [
            'music',
        ]);
        expect(marksOf(doc)).toEqual(['link:music:track:6rqhFgbb']);
    });
});

describe('removeUnsafeLinks', () => {
    it('removes a link whose address can run code, and keeps its text', () => {
        const doc = removeUnsafeLinks(
            parseMarkdown('[Click](javascript:alert(1)) and [read](/album/1)')
        );
        expect(marksOf(doc)).toEqual(['link:/album/1']);
        expect(JSON.stringify(doc)).toContain('Click');
    });

    it('removes a scheme that hides behind a tab or a space, because browsers drop them', () => {
        const doc = removeUnsafeLinks({
            type: 'doc',
            content: [
                {
                    type: 'text',
                    text: 'Hidden',
                    marks: [
                        {
                            type: 'link',
                            attrs: { href: ' java\tscript:alert(1)' },
                        },
                    ],
                },
            ],
        });
        expect(marksOf(doc)).toEqual([]);
    });

    it('keeps web, mail and app links', () => {
        const doc = removeUnsafeLinks(
            parseMarkdown(
                '[a](https://a.com) [b](http://b.com) [c](mailto:c@d.com) [d](/home)'
            )
        );
        expect(marksOf(doc)).toHaveLength(4);
    });

    it('removes an app link when the app allows no schemes', () => {
        const doc = removeUnsafeLinks(
            parseMarkdown('[Play](music:track:6rqhFgbb)')
        );
        expect(marksOf(doc)).toEqual([]);
    });

    it('keeps an app link whose scheme the app allows', () => {
        const doc = removeUnsafeLinks(
            parseMarkdown('[Play](music:track:6rqhFgbb)'),
            ['music']
        );
        expect(marksOf(doc)).toEqual(['link:music:track:6rqhFgbb']);
    });

    it('removes a scheme that runs code, even when the app lists it', () => {
        const doc = removeUnsafeLinks(
            parseMarkdown('[Click](javascript:alert(1))'),
            ['javascript']
        );
        expect(marksOf(doc)).toEqual([]);
    });
});

describe('flattenDoc', () => {
    it('joins paragraphs into one line with a space', () => {
        const doc = flattenDoc(
            parseMarkdown('Glass Harbour\n\nPaper Satellites')
        );
        expect(doc.content).toHaveLength(1);
        expect(stripDoc(doc)).toBe('Glass Harbour Paper Satellites');
    });

    it('joins the items of a list into one line', () => {
        const doc = flattenDoc(parseMarkdown('- Glass Harbour\n- Slow Orbit'));
        expect(stripDoc(doc)).toBe('Glass Harbour Slow Orbit');
    });

    it('keeps bold and italic', () => {
        const doc = flattenDoc(parseMarkdown('# Out **now** on _vinyl_'));
        expect(marksOf(doc)).toEqual(['bold', 'italic']);
    });

    it('turns a link into plain text', () => {
        const doc = flattenDoc(
            parseMarkdown('Follow [Daft Punk](https://open.spotify.com)')
        );
        expect(marksOf(doc)).toEqual([]);
        expect(stripDoc(doc)).toBe('Follow Daft Punk');
    });

    it('gives an empty line for an empty document', () => {
        expect(stripDoc(flattenDoc(parseMarkdown('')))).toBe('');
    });
});

describe('serializeMarkdown', () => {
    it('gives back the markdown of a heading and a list', () => {
        const markdown = '# Notes\n\n- Verse\n- Chorus';
        expect(serializeMarkdown(parseMarkdown(markdown))).toBe(markdown);
    });

    it('keeps the address of a link', () => {
        const markdown = 'See [the album](https://example.com/album)';
        expect(serializeMarkdown(parseMarkdown(markdown))).toBe(markdown);
    });

    it('writes italic text with stars', () => {
        expect(serializeMarkdown(parseMarkdown('Comes _twice_'))).toBe(
            'Comes *twice*'
        );
    });

    it('keeps a task list and whether each task is done', () => {
        const markdown = '- [x] Tune the bass\n- [ ] Record the vocals';
        expect(serializeMarkdown(parseMarkdown(markdown))).toBe(markdown);
    });

    it('keeps highlighted, underlined and struck text', () => {
        const markdown = 'The ==chorus== is <u>loud</u> and ~~slow~~';
        expect(serializeMarkdown(parseMarkdown(markdown))).toBe(markdown);
    });

    it('keeps a code block and a rule', () => {
        const markdown = '```\nplay()\n```\n\n---';
        expect(serializeMarkdown(parseMarkdown(markdown))).toBe(markdown);
    });

    it('keeps the language and the file name of a code block', () => {
        const markdown = '```ts title="main.ts"\nplay();\n```';
        expect(serializeMarkdown(parseMarkdown(markdown))).toBe(markdown);
    });

    it('keeps a code block file name with both kinds of quote', () => {
        const doc = {
            type: 'doc',
            content: [
                {
                    type: 'codeBlock',
                    attrs: { language: 'md', title: `Sam's "b-side".md` },
                    content: [{ type: 'text', text: '# B-side' }],
                },
            ],
        };
        const block = parseMarkdown(serializeMarkdown(doc)).content?.[0];
        expect(block?.attrs?.['title']).toBe(`Sam's "b-side".md`);
    });

    it('reads the file name of a code block as its own attribute', () => {
        const block = parseMarkdown('```ts title="main.ts"\nplay();\n```')
            .content?.[0];
        expect(block?.attrs).toEqual({ language: 'ts', title: 'main.ts' });
    });

    it('turns an empty paragraph into an empty string', () => {
        expect(
            serializeMarkdown({
                type: 'doc',
                content: [{ type: 'paragraph' }],
            })
        ).toBe('');
    });
});
