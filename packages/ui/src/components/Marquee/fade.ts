import { toCssSize, type CssLength } from '../../helpers/css';

// A fade deeper than this share of the box would cover the line in view, like in a one-line marquee that moves up.
const MAX_FADE_SHARE = 0.25;

/** The depth of a marquee's fades: the depth asked for, but no more than a quarter of the box along its motion. */
export function fitFadeDepth(depth: CssLength, box: number): string {
    if (!(box > 0)) return toCssSize(depth);
    const limit = box * MAX_FADE_SHARE;
    if (typeof depth === 'number') return `${Math.min(depth, limit)}px`;
    return `min(${depth}, ${limit}px)`;
}
