import { createContext, use, type ComponentProps } from 'react';
import { useSortable } from '@dnd-kit/react/sortable';
import { SortableKeyboardPlugin } from '@dnd-kit/dom/sortable';

// Optimistic sorting moves DOM nodes during a drag, which a virtual list can't keep, so the items move only on drop.
const PLUGINS = [SortableKeyboardPlugin];

type ReorderHandle = {
    handleRef: (element: Element | null) => void;
    /** The ID of the text that tells how to move an item with the keys. */
    describedBy: string;
};

const ReorderContext = createContext<ReorderHandle | null>(null);

type CollectionItemProps = ComponentProps<'div'> & {
    /** The item's key, which dnd-kit takes as a string or a number. */
    sortableId: string | number;
    index: number;
    describedBy: string;
};

/** An item of a Collection that a person can move. Its handle, if it has one, is the only place that starts a drag. */
export default function CollectionItem({
    sortableId,
    index,
    describedBy,
    children,
    ...props
}: CollectionItemProps) {
    const { ref, handleRef } = useSortable({
        id: sortableId,
        index,
        plugins: PLUGINS,
        transition: null,
    });
    return (
        <ReorderContext value={{ handleRef, describedBy }}>
            <div ref={ref} {...props}>
                {children}
            </div>
        </ReorderContext>
    );
}

/** The handle of the item around it, or null outside an item that a person can move. */
export function useReorderHandle(): ReorderHandle | null {
    return use(ReorderContext);
}
