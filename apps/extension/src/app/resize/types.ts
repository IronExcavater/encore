import type { Size } from '@encore/ui/geometry';

export type BarPolicy = 'hidden' | 'preserve';

export type AppRouteHandle = {
    layout: {
        bar: BarPolicy;
        popup?: Size;
    };
};
