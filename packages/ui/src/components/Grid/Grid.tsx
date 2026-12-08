import Collection, {
    type CollectionLayout,
    type CollectionProps,
} from '../Collection/Collection';

const DEFAULT_MIN_LANE_SIZE = 160;
const DEFAULT_GAP = 12;

export type GridProps<Item> = Omit<CollectionProps<Item>, 'layout'> & {
    /**
     * How the items are placed. By default the lanes follow the width, with a lane for each 160px. `aspectRatio` keeps
     * each item's shape in any width, and `type: 'masonry'` puts items of different heights in the shortest lane.
     */
    layout?:
        | (Omit<CollectionLayout, 'type'> & {
              type?: 'grid' | 'masonry' | undefined;
          })
        | undefined;
};

/**
 * A grid of items, like album covers, on Collection. It renders only the rows in view, and keeps Collection's keyboard
 * and selection. The number of lanes follows the width, and masonry stacks items of different heights.
 */
// Tailwind's `grid` class sets `display: grid`, so the root keeps only Collection's class.
export default function Grid<Item>({ layout = {}, ...props }: GridProps<Item>) {
    return (
        <Collection
            {...props}
            layout={{
                minLaneSize: DEFAULT_MIN_LANE_SIZE,
                gap: DEFAULT_GAP,
                ...layout,
                type: layout.type ?? 'grid',
            }}
        />
    );
}
