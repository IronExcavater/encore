import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import markdown from 'highlight.js/lib/languages/markdown';
import plaintext from 'highlight.js/lib/languages/plaintext';
import python from 'highlight.js/lib/languages/python';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import { createLowlight } from 'lowlight';

// ponytail: a short list of grammars keeps the chunk small; register more when notes need them.
/** The lowlight instance with the languages that code blocks colour. Their aliases, like `ts`, work too. */
export const lowlight = createLowlight({
    bash,
    css,
    javascript,
    json,
    markdown,
    plaintext,
    python,
    typescript,
    xml,
});

// A Map holds only its own keys, so a language like `constructor` finds no name.
const LANGUAGE_NAMES = new Map<string, string>([
    ['bash', 'Bash'],
    ['sh', 'Bash'],
    ['css', 'CSS'],
    ['javascript', 'JavaScript'],
    ['js', 'JavaScript'],
    ['json', 'JSON'],
    ['markdown', 'Markdown'],
    ['md', 'Markdown'],
    ['python', 'Python'],
    ['py', 'Python'],
    ['typescript', 'TypeScript'],
    ['ts', 'TypeScript'],
    ['xml', 'XML'],
    ['html', 'HTML'],
]);

// A title is a quoted value after `title=`, in single quotes or in double quotes with backslash escapes.
const TITLE_PATTERN = /(?:^|\s)title=(?:"((?:[^"\\]|\\.)*)"|'([^']*)')/;

// The info string is the rest of the fence's first line.
const FENCE_PATTERN = /^\s*(?:`{3,}|~{3,})([^\n]*)/;

type CodeInfo = { language: string | null; title: string | null };

/** Reads the language and the file name from the info string of a markdown fence, like `ts title="main.ts"`. */
export function parseCodeInfo(info: string): CodeInfo {
    const match = TITLE_PATTERN.exec(info);
    const escaped = match?.[1];
    const title =
        escaped !== undefined
            ? escaped.replace(/\\(["\\])/g, '$1')
            : (match?.[2] ?? null);
    const rest = match ? info.replace(match[0], '') : info;
    const language = rest.trim().split(/\s+/)[0] || null;
    return { language, title };
}

/** Writes the info string of a markdown fence from a language and a file name. */
export function formatCodeInfo(
    language: string | null,
    title: string | null
): string {
    if (!title) return language ?? '';
    // Single quotes need no escapes, so they hold a title with double quotes when it has no apostrophe.
    const isSingle = title.includes('"') && !title.includes("'");
    const quoted = isSingle
        ? `'${title}'`
        : `"${title.replace(/["\\]/g, '\\$&')}"`;
    return [language, `title=${quoted}`].filter(Boolean).join(' ');
}

/** The name of a language for a person, like `TypeScript` for `ts`, or the short name when it has none. */
export function nameLanguage(language: string): string {
    return LANGUAGE_NAMES.get(language.toLowerCase()) ?? language;
}

/**
 * A code block with syntax colours, a language and a file name. Markdown keeps both in the fence:
 * ` ```ts title="main.ts" `.
 */
export const CodeBlock = CodeBlockLowlight.extend({
    addAttributes() {
        return {
            ...this.parent?.(),
            title: {
                default: null,
                parseHTML: (element) => element.getAttribute('data-title'),
                renderHTML: (attributes) =>
                    attributes['title']
                        ? { 'data-title': attributes['title'] }
                        : {},
            },
        };
    },

    parseMarkdown: (token, helpers) => {
        // Only a fence has an info string, and an indented block is code too.
        const fence = FENCE_PATTERN.exec(token.raw ?? '');
        if (!fence && token.codeBlockStyle !== 'indented') return [];
        const text = typeof token.text === 'string' ? token.text : '';
        return helpers.createNode(
            'codeBlock',
            // The parser drops the backslash escapes of the info string, so the title reads from the raw fence.
            parseCodeInfo(fence?.[1] ?? ''),
            text ? [helpers.createTextNode(text)] : []
        );
    },

    renderMarkdown: (node, helpers) => {
        const attrs = node.attrs ?? {};
        const info = formatCodeInfo(
            (attrs['language'] as string | null) ?? null,
            (attrs['title'] as string | null) ?? null
        );
        const body = node.content ? helpers.renderChildren(node.content) : '';
        return ['```' + info, body, '```'].join('\n');
    },
}).configure({
    lowlight,
    // A block with no language stays plain, so the editor never guesses a language for a lyric.
    defaultLanguage: 'plaintext',
});
