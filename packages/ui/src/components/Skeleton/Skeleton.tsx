import {
    Children,
    cloneElement,
    useId,
    type HTMLAttributes,
    type ReactElement,
    type ReactNode,
} from 'react';
import { useRender } from '@base-ui/react/use-render';
import clsx from 'clsx';

import Link from '../Link/Link';
import Text from '../Text/Text';
import { varySkeleton } from './variation';

// Text and Link hold only inline text, so a line can hold their text and take its size.
const TEXT_COMPONENTS = new Set<unknown>([Text, Link]);

// These elements hold a line of text, so an empty one shows a line in the text's font, height and alignment.
const TEXT_TAGS = new Set<unknown>([
    'a',
    'b',
    'blockquote',
    'caption',
    'cite',
    'code',
    'dd',
    'dt',
    'em',
    'figcaption',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'label',
    'legend',
    'li',
    'p',
    'q',
    'small',
    'strong',
    'td',
    'th',
    'time',
]);

type ChildProps = {
    children?: ReactNode;
    doc?: unknown;
    format?: unknown;
};

export type SkeletonProps = Omit<HTMLAttributes<HTMLElement>, 'children'> & {
    /**
     * The element whose size and place the placeholder takes: a cover `<img>`, an icon, a Button or a whole row. A Text
     * or a Link shows a line as long as its text in its own font and alignment. With no text yet, like
     * `<Text>{track?.name}</Text>`, the line is as long as a name of 8 to 22 characters, and so is the line of an empty
     * paragraph or heading. Set `--skeleton-width` in `style` for another length.
     */
    children: ReactElement<ChildProps>;
    /** Whether the placeholder shows. When false, the children show as they are, without the Skeleton's props. */
    loading?: boolean;
};

/**
 * A quiet placeholder in the shape of its child while content loads, with a shimmer unless a person asks for less
 * motion. The child is inert, so nobody can focus, point at or read it. Mark the region that loads with `aria-busy`.
 */
export default function Skeleton({
    children,
    loading = true,
    className,
    style,
    ...props
}: SkeletonProps) {
    const { chars, offset } = varySkeleton(useId());
    const line = holdLine(children);
    const isText = line !== undefined;
    const placeholder = useRender({
        render: line ?? children,
        enabled: loading,
        props: {
            // A Text reads its direction from its content, so with no content yet the line takes the direction around it.
            ...(isText && { dir: undefined }),
            ...props,
            inert: true,
            className: clsx('skeleton', className),
            'data-skeleton': isText ? 'text' : 'box',
            style: {
                '--skeleton-width': `${chars}ch`,
                '--skeleton-offset': offset,
                ...style,
            },
        },
    });
    return placeholder ?? children;
}

// The child's own props win the merge in useRender, so the line goes in before it.
function holdLine(
    child: ReactElement<ChildProps>
): ReactElement<ChildProps> | undefined {
    const { children, doc, format = 'plain' } = child.props;
    const isEmpty = Children.toArray(children).every((node) => node === '');
    const holdsText =
        TEXT_COMPONENTS.has(child.type) ||
        (TEXT_TAGS.has(child.type) && isEmpty);
    // Markdown, HTML and a document have blocks of their own, so they stay a box.
    const isPlain = format === 'plain' && doc === undefined;
    if (!holdsText || !isPlain) return undefined;
    return cloneElement(
        child,
        undefined,
        <span data-part="line">{children}</span>
    );
}
