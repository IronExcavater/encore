import { useCallback } from 'react';
import { useDraggable } from '@dnd-kit/react';

import { GripVertical } from '@encore/icons';

import Button from '../Button/Button';
import Tooltip from '../Tooltip/Tooltip';

export type TableRowHandleProps = {
    rowKey: string;
    /** The name of the row, which the handle's name repeats. */
    label: string;
    size: 'small' | 'medium';
    /** Why the row can't move now, which the tooltip says. */
    blocked: string | undefined;
    describedBy: string;
};

/** The handle that moves a row of a Table: a thin rail on the row's start edge, with a drag, or Space and the arrow keys. */
export default function TableRowHandle({
    rowKey,
    label,
    size,
    blocked,
    describedBy,
}: TableRowHandleProps) {
    const { ref, handleRef } = useDraggable({
        id: rowKey,
        type: 'row',
        disabled: blocked !== undefined,
    });
    // The handle sits in a cell, and the whole row floats during a drag.
    const setRefs = useCallback(
        (element: HTMLButtonElement | null) => {
            handleRef(element);
            ref(element?.closest('tr') ?? null);
        },
        [ref, handleRef]
    );
    const name = `Move ${label}`;
    return (
        <Tooltip label={blocked ?? name}>
            <Button
                ref={setRefs}
                data-part="rail"
                variant="tertiary"
                size={size}
                icon={<GripVertical aria-hidden />}
                aria-label={name}
                aria-describedby={describedBy}
                // A disabled handle keeps focus, so its tooltip can say why the row can't move.
                disabled={blocked !== undefined}
                focusableWhenDisabled
            />
        </Tooltip>
    );
}
