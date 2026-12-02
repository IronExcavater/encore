import { useId, type HTMLAttributes, type ReactElement } from 'react';
import { useRender } from '@base-ui/react/use-render';
import clsx from 'clsx';

import { varySkeleton } from './variation';

export type SkeletonProps = Omit<HTMLAttributes<HTMLElement>, 'children'> & {
    /**
     * The element whose size and place the placeholder takes, like a cover or a Button. An element with no content
     * yet, like `<Text render={<p />}>{track?.name}</Text>`, shows one line of text with a varied width.
     */
    children: ReactElement;
    /** Whether the placeholder shows. When false, the children show as they are, without the Skeleton's props. */
    loading?: boolean;
};

/**
 * A quiet placeholder in the shape of its child while content loads, with a shimmer unless a person asks for less
 * motion. Nobody can see, point at, focus or read the child, so mark the region that loads with `aria-busy`.
 */
export default function Skeleton({
    children,
    loading = true,
    className,
    style,
    ...props
}: SkeletonProps) {
    const { width, offset } = varySkeleton(useId());
    const placeholder = useRender({
        render: children,
        enabled: loading,
        props: {
            ...props,
            className: clsx('skeleton', className),
            style: {
                '--skeleton-width': `${width}%`,
                '--skeleton-offset': offset,
                ...style,
            },
        },
    });
    return placeholder ?? children;
}
