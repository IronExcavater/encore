import {
    Children,
    lazy,
    useEffect,
    Suspense,
    type ComponentProps,
    type CSSProperties,
    type ReactElement,
    type ReactNode,
} from 'react';
import { useRender } from '@base-ui/react/use-render';
import type { JSONContent } from '@tiptap/core';
import clsx from 'clsx';
import { useTextSettings } from '../TextProvider/TextProvider';
import { stripDoc, stripMarkup } from '../../tiptap/plain';
import { decorateNouns } from './NounWord';

const loadFormatter = () => import('../../tiptap/FormattedText');
// Tiptap is large, so it loads in its own chunk.
const FormattedText = lazy(loadFormatter);

let isPreloading = false;

// Most surfaces show formatted text soon after they open, so the chunk loads when the browser is idle.
function preloadFormatter() {
    if (isPreloading) return;
    isPreloading = true;
    const load = () => void loadFormatter().catch(console.error);
    if (!('requestIdleCallback' in window)) {
        setTimeout(load);
        return;
    }
    // The check for requestIdleCallback above guards this, and the compat rule can't see it.
    // oxlint-disable-next-line compat/compat
    requestIdleCallback(load);
}

type SharedProps = Omit<ComponentProps<'span'>, 'style' | 'children'> & {
    /** Shows only inline content, for the name of a control like a button. Formatted links and blocks become plain text. */
    inline?: boolean;
    /** The most lines to show. Longer text ends with an ellipsis, and assistive technology still gets all of it. */
    maxLines?: number | undefined;
    /** Another element to render, like `<h2 />` or `<p />`. */
    render?: ReactElement | undefined;
    style?: CSSProperties | undefined;
};

type PlainProps = {
    /** How to read the children: as they are, or as markdown or HTML. */
    format?: 'plain';
    children?: ReactNode;
    doc?: undefined;
};

type MarkupProps = {
    format: 'markdown' | 'html';
    /** Markdown or HTML. HTML keeps only the tags and attributes of the shared schema, so unsafe HTML can't run. */
    children: string;
    doc?: undefined;
};

type DocProps = {
    /** A Tiptap document, like the value of a TextField with `format="doc"`. */
    doc: JSONContent;
    format?: undefined;
    children?: undefined;
};

export type TextProps = SharedProps & (PlainProps | MarkupProps | DocProps);

/**
 * Shows text: plain children as they are, or markdown, HTML or a Tiptap document through a lazy formatter. It has no
 * typography of its own, so it takes its parent's, and classes like `text-large font-bold text-subdued` change it. An
 * icon in the text takes the text's size and colour.
 */
export default function Text({
    inline = false,
    maxLines,
    render,
    format = 'plain',
    doc,
    className,
    style,
    children,
    ...props
}: TextProps) {
    const markup = typeof children === 'string' ? children : '';
    const sourceFormat = doc === undefined ? format : 'doc';
    const isFormatted = sourceFormat !== 'plain';
    // Formatted content has blocks of its own, like paragraphs and lists, so it needs a block container.
    const hasBlocks = isFormatted && !inline;
    const findNouns = useTextSettings()?.findNouns;
    useEffect(preloadFormatter, []);
    // Only the words of plain children get nouns, so an element in them, like a Link, stays as it is.
    let rendered: ReactNode = findNouns
        ? Children.map(children, (child) =>
              typeof child === 'string'
                  ? decorateNouns(child, findNouns, !inline)
                  : child
          )
        : children;
    if (doc !== undefined) {
        rendered = (
            <Suspense fallback={<Pending>{stripDoc(doc)}</Pending>}>
                <FormattedText doc={doc} inline={inline} />
            </Suspense>
        );
    } else if (format !== 'plain') {
        rendered = (
            <Suspense
                fallback={<Pending>{stripMarkup(format, markup)}</Pending>}
            >
                <FormattedText
                    format={format}
                    markup={markup}
                    inline={inline}
                />
            </Suspense>
        );
    }

    return useRender({
        render,
        defaultTagName: hasBlocks ? 'div' : 'span',
        props: {
            dir: 'auto',
            ...props,
            children: rendered,
            className: clsx('text', className),
            'data-format': isFormatted ? sourceFormat : undefined,
            'data-inline': inline || undefined,
            'data-clamped': maxLines !== undefined || undefined,
            style: { '--text-lines': maxLines, ...style },
        },
    });
}

type PendingProps = {
    children: string;
};

// The words show at once and pulse until their formatting loads, so the text never looks broken.
function Pending({ children }: PendingProps) {
    return (
        <span data-part="pending" aria-busy="true">
            {children}
        </span>
    );
}
