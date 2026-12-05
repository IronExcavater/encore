import type { Extensions } from '@tiptap/core';
import Blockquote from '@tiptap/extension-blockquote';
import Bold from '@tiptap/extension-bold';
import Code from '@tiptap/extension-code';
import CodeBlock from '@tiptap/extension-code-block';
import Document from '@tiptap/extension-document';
import HardBreak from '@tiptap/extension-hard-break';
import Heading from '@tiptap/extension-heading';
import Highlight from '@tiptap/extension-highlight';
import HorizontalRule from '@tiptap/extension-horizontal-rule';
import Italic from '@tiptap/extension-italic';
import Link from '@tiptap/extension-link';
import {
    BulletList,
    ListItem,
    OrderedList,
    TaskItem,
    TaskList,
} from '@tiptap/extension-list';
import Paragraph from '@tiptap/extension-paragraph';
import Strike from '@tiptap/extension-strike';
import Text from '@tiptap/extension-text';
import Underline from '@tiptap/extension-underline';

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);
// These schemes run code or show a page that the address holds, so an app's list of schemes can't allow them.
const BLOCKED_PROTOCOLS = new Set([
    'javascript:',
    'vbscript:',
    'data:',
    'blob:',
    'file:',
]);
// A relative address resolves against this base, so it counts as a web address.
const RELATIVE_BASE = 'https://relative.invalid';

/**
 * Whether a link address is safe to open: a web or mail address, or an app link with one of `appSchemes`, like
 * `music:` for a desktop app. Never one that runs code, like `javascript:`.
 */
export function isSafeHref(
    href: unknown,
    appSchemes: readonly string[] = []
): boolean {
    if (typeof href !== 'string') return false;
    // The URL parser drops tabs, line breaks and leading spaces as a browser does, so a hidden scheme shows.
    const url = URL.parse(href, RELATIVE_BASE);
    if (!url || BLOCKED_PROTOCOLS.has(url.protocol)) return false;
    if (SAFE_PROTOCOLS.has(url.protocol)) return true;
    // The parser writes a scheme in lower case and ends it with a colon.
    return appSchemes.some(
        (scheme) => `${scheme.toLowerCase()}:` === url.protocol
    );
}

/**
 * The nodes and marks of formatted text. Text reads with them and TextField writes with them, so a value looks the
 * same in both. Each one has markdown, so a value goes to markdown and back with no loss. Links can also use
 * `appSchemes`, like `music:` for a desktop app.
 */
export function createSchema(appSchemes: readonly string[] = []): Extensions {
    return [
        Document,
        Paragraph,
        Text,
        HardBreak,
        // Small surfaces have no room for six sizes of heading, so three levels give a page its structure.
        Heading.configure({ levels: [1, 2, 3] }),
        Blockquote,
        // Tab keeps moving focus out of a code block, so the keyboard never stays trapped in the field.
        CodeBlock,
        HorizontalRule,
        BulletList,
        OrderedList,
        ListItem,
        TaskList,
        TaskItem.configure({
            nested: true,
            a11y: {
                checkboxLabel: (node, checked) =>
                    `${checked ? 'Done' : 'To do'}: ${node.textContent || 'empty task'}`,
            },
        }),
        Bold,
        Italic,
        Underline,
        Strike,
        Code,
        Highlight,
        Link.configure({
            // A click in the editor puts the caret in the link, so a person can edit its text.
            openOnClick: false,
            autolink: true,
            linkOnPaste: true,
            defaultProtocol: 'https',
            // Tiptap's own check refuses an app link, and its list of schemes is global, so one rule decides alone.
            isAllowedUri: (url) => isSafeHref(url, appSchemes),
            // Text renders links with Link, and these attributes give the editor's links the same look.
            HTMLAttributes: {
                class: 'link',
                'data-underline': 'always',
                target: '_blank',
                rel: 'noopener noreferrer nofollow',
            },
        }),
    ];
}

/** The schema with only web and mail links. */
export const SCHEMA: Extensions = createSchema();
