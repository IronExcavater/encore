import type { JSONContent } from '@tiptap/core';
import { generateJSON } from '@tiptap/html';
import { MarkdownManager } from '@tiptap/markdown';

import { createSchema, isSafeHref, SCHEMA } from './schema';

// Text and hard breaks are the inline nodes, and every other node holds blocks.
const INLINE_NODES = new Set(['text', 'hardBreak']);

// Only Text and TextField load this module, so the parser is built once, when the first of them needs it.
const markdownParser = new MarkdownManager({ extensions: SCHEMA });

/** Turns markdown into a Tiptap document. */
export function parseMarkdown(markup: string): JSONContent {
    return markdownParser.parse(markup);
}

/** Turns a Tiptap document into markdown. */
export function serializeMarkdown(doc: JSONContent): string {
    return markdownParser.serialize(doc);
}

/** Turns HTML into a Tiptap document. Only the tags and attributes of the schema stay, and links to `appSchemes`. */
export function parseHtml(
    markup: string,
    appSchemes: readonly string[] = []
): JSONContent {
    // The link rule drops an address as it parses, so it must know the app's schemes then.
    const schema = appSchemes.length > 0 ? createSchema(appSchemes) : SCHEMA;
    return generateJSON(markup, schema) as JSONContent;
}

/** Removes each link whose address can run code, like `javascript:`, and keeps its text. `appSchemes` stay. */
export function removeUnsafeLinks(
    node: JSONContent,
    appSchemes: readonly string[] = []
): JSONContent {
    const marks = node.marks?.filter(
        (mark) =>
            mark.type !== 'link' || isSafeHref(mark.attrs?.['href'], appSchemes)
    );
    const content = node.content?.map((child) =>
        removeUnsafeLinks(child, appSchemes)
    );
    return {
        ...node,
        ...(marks && { marks }),
        ...(content && { content }),
    };
}

/** Joins the blocks of a document into one paragraph of inline content without links, for the name of a control. */
export function flattenDoc(doc: JSONContent): JSONContent {
    const content = collectLines(doc).flatMap((line, index) =>
        index === 0 ? line : [{ type: 'text', text: ' ' }, ...line]
    );
    return { type: 'doc', content: [{ type: 'paragraph', content }] };
}

// A line is the inline content of one block, like a paragraph, a heading or a list item.
function collectLines(node: JSONContent): JSONContent[][] {
    const children = node.content ?? [];
    const isLine = children.some((child) => INLINE_NODES.has(child.type ?? ''));
    if (isLine) return [children.map(removeLink)];
    return children.flatMap(collectLines);
}

function removeLink(node: JSONContent): JSONContent {
    const marks = node.marks?.filter((mark) => mark.type !== 'link');
    return { ...node, ...(marks && { marks }) };
}
