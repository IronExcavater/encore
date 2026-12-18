import { useMemo, type ReactNode } from 'react';
import type { JSONContent } from '@tiptap/core';
import { renderToReactElement } from '@tiptap/static-renderer/pm/react';

import { Check } from '@encore/icons';

import Link from '../components/Link/Link';
import ScrollArea from '../components/ScrollArea/ScrollArea';
import { decorateNouns } from '../components/Text/NounWord';
import { useTextSettings } from '../components/TextProvider/TextProvider';
import {
    flattenDoc,
    parseHtml,
    parseMarkdown,
    removeUnsafeLinks,
} from './markup';
import { SCHEMA } from './schema';

// Everything that needs Tiptap to read lives in this module, so Text loads it as one lazy chunk.

const BLOCK_OPTIONS = {
    nodeMapping: { text: LinkedText, taskItem: TaskItem, codeBlock: CodeBlock },
    markMapping: { link: LinkMark },
};
// After flattenDoc, the one paragraph renders as its content, so a control holds no block.
const INLINE_OPTIONS = {
    nodeMapping: { paragraph: BareParagraph, text: UnlinkedText },
};

type FormattedTextProps = (
    | { format: 'markdown' | 'html'; markup: string; doc?: undefined }
    | { doc: JSONContent; format?: undefined; markup?: undefined }
) & {
    inline: boolean;
};

type LinkMarkProps = {
    mark: { attrs: Record<string, unknown> };
    children?: ReactNode;
};

// A link in formatted text sits in a sentence, so it always has an underline.
function LinkMark({ mark, children }: LinkMarkProps) {
    return (
        <Link href={String(mark.attrs['href'] ?? '')} underline="always">
            {children}
        </Link>
    );
}

// A long line of code scrolls under the library's bar, so a narrow box never spills.
function CodeBlock({ children }: { children?: ReactNode }) {
    return (
        <ScrollArea orientation="horizontal" data-part="code-block">
            <pre>
                <code>{children}</code>
            </pre>
        </ScrollArea>
    );
}

type TextNodeProps = {
    node: {
        text?: string | undefined;
        marks: readonly { type: { name: string } }[];
    };
};

function LinkedText({ node }: TextNodeProps) {
    return <NounText node={node} linked />;
}

function UnlinkedText({ node }: TextNodeProps) {
    return <NounText node={node} linked={false} />;
}

// Plain Text decorates its words with the same function, so nouns look the same in every format.
function NounText({ node, linked }: TextNodeProps & { linked: boolean }) {
    const findNouns = useTextSettings()?.findNouns;
    const text = node.text ?? '';
    // A link holds no other link or picture, so its words stay as they are.
    const isLinkText = node.marks.some((mark) => mark.type.name === 'link');
    if (!findNouns || isLinkText) return text;
    return decorateNouns(text, findNouns, linked);
}

type BareParagraphProps = {
    children?: ReactNode;
};

type TaskItemProps = {
    node: { attrs: Record<string, unknown> };
    children?: ReactNode;
};

// Text only shows a task, so its box is a picture, and hidden words say whether it is done.
function TaskItem({ node, children }: TaskItemProps) {
    const checked = node.attrs['checked'] === true;
    return (
        <li data-type="taskItem" data-checked={checked}>
            <span data-part="check" aria-hidden>
                {checked && <Check />}
            </span>
            <div>
                <span className="sr-only">
                    {checked ? 'Done: ' : 'To do: '}
                </span>
                {children}
            </div>
        </li>
    );
}

function BareParagraph({ children }: BareParagraphProps) {
    return <>{children}</>;
}

/** Renders markdown, HTML or a Tiptap document with the static renderer, so no editor loads. Text loads it lazily. */
export default function FormattedText({
    format,
    markup,
    doc,
    inline,
}: FormattedTextProps) {
    const linkSchemes = useTextSettings()?.linkSchemes;
    // Parsing takes time, so a new render with the same source keeps the document.
    const content = useMemo(() => {
        const parsed =
            doc ??
            (format === 'html'
                ? parseHtml(markup, linkSchemes)
                : parseMarkdown(markup));
        const safe = removeUnsafeLinks(parsed, linkSchemes);
        return inline ? flattenDoc(safe) : safe;
    }, [format, markup, doc, inline, linkSchemes]);

    return renderToReactElement({
        content,
        extensions: SCHEMA,
        options: inline ? INLINE_OPTIONS : BLOCK_OPTIONS,
    });
}
