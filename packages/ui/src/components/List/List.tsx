import clsx from 'clsx';

import Collection, {
    type CollectionLayout,
    type CollectionProps,
} from '../Collection/Collection';

export type ListProps<Item> = Omit<CollectionProps<Item>, 'layout'> & {
    /** How the rows are placed: the flow, the lanes for a list in columns, the gap and the row size. */
    layout?: Omit<CollectionLayout, 'type'> | undefined;
};

/**
 * A list of rows, like the tracks of a playlist, on Collection. It renders only the rows in view, and keeps
 * Collection's keyboard and selection. The rows flow down or across, in one lane or in columns.
 */
export default function List<Item>({
    layout = {},
    className,
    ...props
}: ListProps<Item>) {
    return (
        <Collection
            {...props}
            layout={{ ...layout, type: 'list' }}
            className={clsx('list', className)}
        />
    );
}
