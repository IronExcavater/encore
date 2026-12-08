import { useMemo } from 'react';
import clsx from 'clsx';

import { GripVertical } from '@encore/icons';

import { composeRefs } from '../../helpers/ref';
import Button, { type ButtonProps } from '../Button/Button';
import { useReorderHandle } from './CollectionItem';

export type CollectionHandleProps = Omit<
    Extract<ButtonProps, { children?: undefined }>,
    'icon' | 'aria-label'
> & {
    /** The name of the handle, like "Move Glass Harbour". Name the item, as a screen reader reads only the handle. */
    'aria-label'?: string | undefined;
};

/**
 * The place to pick up an item of a Collection that has `onReorder`. A drag from the handle moves the item, and Space or
 * Enter on it picks the item up for the arrow keys. In a collection that can't reorder, it renders nothing.
 */
export default function CollectionHandle({
    'aria-label': label = 'Move',
    'aria-describedby': describedBy,
    variant = 'tertiary',
    size = 'small',
    className,
    ref,
    ...props
}: CollectionHandleProps) {
    const handle = useReorderHandle();
    const handleRef = handle?.handleRef;
    const setRefs = useMemo(
        () => composeRefs(handleRef, ref),
        [handleRef, ref]
    );
    if (!handle) return null;
    return (
        <Button
            {...props}
            ref={setRefs}
            variant={variant}
            size={size}
            icon={<GripVertical aria-hidden />}
            aria-label={label}
            aria-describedby={clsx(handle.describedBy, describedBy)}
            className={clsx('collection-handle', className)}
        />
    );
}
