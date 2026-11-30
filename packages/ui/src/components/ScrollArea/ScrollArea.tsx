import {
    useMemo,
    useRef,
    type CSSProperties,
    type ReactNode,
    type Ref,
} from 'react';
import { ScrollArea as BaseScrollArea } from '@base-ui/react/scroll-area';
import clsx from 'clsx';
import { toCssSize, type CssLength } from '../../helpers/css';
import { composeRefs } from '../../helpers/ref';
import useTrackPaging from './useTrackPaging';

export type ScrollAreaProps = Omit<
    BaseScrollArea.Root.Props,
    // Base UI gives the root a presentation role, so another element there, like main, would lose its own role.
    'className' | 'style' | 'children' | 'render'
> & {
    /** The content that scrolls. */
    children: ReactNode;
    /** The axes that scroll and get a bar. */
    orientation?: 'vertical' | 'horizontal' | 'both';
    /** `overlay` puts the bar over the content. `gutter` always keeps room for it, so the content never moves. */
    layout?: 'overlay' | 'gutter';
    /** When the bar shows: always, while the pointer is over the area or it scrolls, only while it scrolls, or never. */
    visibility?: 'always' | 'auto' | 'scroll' | 'hidden';
    /** What a press on the track does: jump to that spot, or scroll one page towards it, and again while held. */
    trackClick?: 'jump' | 'page';
    /** Fades the content at an edge while more content is past it. `true` uses the theme's size. */
    fade?: boolean | CssLength;
    /** The thickness of the thumb at rest. */
    size?: CssLength;
    /** The thickness of the thumb while the bar is hovered or dragged. */
    hoverSize?: CssLength;
    /** The space between the bar and the edge of the area. */
    inset?: CssLength;
    /** Makes the area a tab stop while it overflows. Turn it off when the content has its own focusable rows, like a menu. */
    focusable?: boolean;
    /** The element that scrolls, for a virtual list or `scrollIntoView`. */
    viewportRef?: Ref<HTMLDivElement> | undefined;
    /** Names the area, which a screen reader reads when it takes focus. */
    'aria-label'?: string | undefined;
    /** Names the area from the ids of other elements. */
    'aria-labelledby'?: string | undefined;
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

/**
 * An area that scrolls natively, with a thin bar of our own in place of the browser's, on Base UI's `ScrollArea`.
 * Wheel, touch, keyboard, find-in-page and `scrollIntoView` keep working.
 */
export default function ScrollArea({
    children,
    orientation = 'vertical',
    layout = 'overlay',
    visibility = 'auto',
    trackClick = 'jump',
    fade = false,
    size = 6,
    hoverSize = 10,
    inset = 2,
    focusable = true,
    viewportRef,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    className,
    style,
    ...props
}: ScrollAreaProps) {
    const scrollsY = orientation !== 'horizontal';
    const scrollsX = orientation !== 'vertical';
    const showsBars = visibility !== 'hidden';
    const isNamed = ariaLabel !== undefined || ariaLabelledBy !== undefined;
    const viewport = useRef<HTMLDivElement>(null);
    // The area pages with its own viewport element, and the caller's ref still gets it.
    const ref = useMemo(
        () => composeRefs<HTMLDivElement>(viewport, viewportRef),
        [viewportRef]
    );
    const pageOnPress = useTrackPaging(viewport, trackClick === 'page');
    const fadeSize = typeof fade === 'boolean' ? undefined : toCssSize(fade);

    return (
        <BaseScrollArea.Root
            {...props}
            className={clsx('scroll-area', className)}
            data-orientation={orientation}
            data-layout={layout}
            data-visibility={visibility}
            data-track-click={trackClick}
            data-fade={fade === false ? undefined : ''}
            style={{
                '--scroll-area-size': toCssSize(size),
                '--scroll-area-size-hover': toCssSize(hoverSize),
                '--scroll-area-inset': toCssSize(inset),
                '--scroll-area-fade': fadeSize,
                ...style,
            }}
        >
            <BaseScrollArea.Viewport
                ref={ref}
                data-part="viewport"
                // A named area that takes focus is a region, so a screen reader can find it and read its name.
                role={isNamed ? 'region' : undefined}
                aria-label={ariaLabel}
                aria-labelledby={ariaLabelledBy}
                // Without a tab index, the viewport takes no focus at all, so a menu holds only its rows.
                {...(focusable ? {} : { tabIndex: undefined })}
                style={{
                    overflowX: scrollsX ? 'scroll' : 'hidden',
                    overflowY: scrollsY ? 'scroll' : 'hidden',
                }}
            >
                <BaseScrollArea.Content
                    data-part="content"
                    // Content that only scrolls down takes the viewport's width, so its text wraps or cuts off.
                    style={scrollsX ? undefined : { minWidth: 0 }}
                >
                    {children}
                </BaseScrollArea.Content>
            </BaseScrollArea.Viewport>
            {showsBars && scrollsY && (
                <BaseScrollArea.Scrollbar
                    orientation="vertical"
                    data-part="scrollbar"
                    onPointerDown={pageOnPress}
                >
                    <BaseScrollArea.Thumb data-part="thumb" />
                </BaseScrollArea.Scrollbar>
            )}
            {showsBars && scrollsX && (
                <BaseScrollArea.Scrollbar
                    orientation="horizontal"
                    data-part="scrollbar"
                    onPointerDown={pageOnPress}
                >
                    <BaseScrollArea.Thumb data-part="thumb" />
                </BaseScrollArea.Scrollbar>
            )}
            {showsBars && scrollsX && scrollsY && (
                <BaseScrollArea.Corner data-part="corner" />
            )}
        </BaseScrollArea.Root>
    );
}
