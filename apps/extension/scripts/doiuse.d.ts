// The doiuse package has types, but its exports don't point to them, so this declares the part that checkCss uses.
declare module 'doiuse' {
    import type { Plugin } from 'postcss';

    type FeatureUsage = {
        feature: string;
        featureData?: { missing?: string | undefined } | undefined;
        message: string;
    };

    type DoIUseOptions = {
        browsers: readonly string[];
        ignore?: readonly string[] | undefined;
        onFeatureUsage?: ((usage: FeatureUsage) => void) | undefined;
    };

    export default function doiuse(options: DoIUseOptions): Plugin;
}
