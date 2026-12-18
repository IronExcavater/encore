import {
    useCallback,
    useRef,
    type CSSProperties,
    type ReactNode,
    type Ref,
} from 'react';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import { ScrollArea as BaseScrollArea } from '@base-ui/react/scroll-area';
import clsx from 'clsx';

import type { CssLength } from '../../helpers/css';
import FadeBox from '../FadeBox/FadeBox';
import ScrollArrow from './ScrollArrow';

export type ScrollAreaProps = Omit<
    BaseScrollArea.Root.Props,
    // Base UI gives the root a presentation role, so another element there, like main, would lose its own role.
    'className' | 'style' | 'children' | 'render'
> & {
    /** The content that scrolls. */
    children: ReactNode;
    /** The axis that scrolls and gets a bar, or `both` for a bar on each axis. */
    orientation?: 'vertical' | 'horizontal' | 'both';
    /** When the bar shows: while the pointer is over the area or it scrolls, or only while it scrolls. */
    visibility?: 'auto' | 'scroll';
    /** Fades the edges that have more content past them, `true` for the default depth or a depth of its own. */
    fade?: boolean | CssLength;
    /** Makes the area a tab stop while it overflows. Turn it off when the content has its own focusable rows, like a menu. */
    focusable?: boolean;
    /** Names the area, which a screen reader reads when it takes focus. */
    'aria-label'?: string | undefined;
    /** Names the area from the ids of other elements. */
    'aria-labelledby'?: string | undefined;
    /** The element that scrolls, for code that reads or sets its scroll position, like a virtual list. */
    viewportRef?: Ref<HTMLDivElement> | undefined;
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

const BOTH_AXES = ['vertical', 'horizontal'] as const;
const FADE_DEPTH = 24;
const FADE_EDGES = {
    vertical: ['top', 'bottom'],
    horizontal: ['left', 'right'],
    both: ['top', 'right', 'bottom', 'left'],
} as const;

// Only the axes that scroll take overflow, so the other axis cuts its content off.
const VIEWPORT_STYLES = {
    vertical: { overflowX: 'hidden' },
    horizontal: { overflowY: 'hidden' },
    both: undefined,
} as const;

/**
 * An area that scrolls natively, with a thin bar of our own in place of the browser's, on Base UI's `ScrollArea`.
 * Wheel, touch, keyboard, find-in-page and `scrollIntoView` keep working.
 */
export default function ScrollArea({
    children,
    orientation = 'vertical',
    visibility = 'auto',
    fade = false,
    focusable = true,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    viewportRef,
    className,
    style,
    onScroll,
    dir,
    ...props
}: ScrollAreaProps) {
    const isVertical = orientation === 'vertical';
    const bars = orientation === 'both' ? BOTH_AXES : [orientation];
    const isNamed = ariaLabel !== undefined || ariaLabelledBy !== undefined;
    // The fade of each side follows the scroll in CSS, so the FadeBox only gives the mask its edges.
    const fadeBox =
        fade === false ? undefined : (
            <FadeBox
                depth={fade === true ? FADE_DEPTH : fade}
                edges={[...FADE_EDGES[orientation]]}
                roundCorners={false}
            />
        );
    const ownViewport = useRef<HTMLDivElement | null>(null);
    // The arrows and the consumer both need the viewport, and a stable ref keeps React from attaching it again.
    const setViewport = useCallback(
        (node: HTMLDivElement | null) => {
            ownViewport.current = node;
            if (typeof viewportRef === 'function') viewportRef(node);
            else if (viewportRef) viewportRef.current = node;
        },
        [viewportRef]
    );

    const root = (
        <BaseScrollArea.Root
            {...props}
            dir={dir}
            className={clsx('scroll-area', className)}
            style={style}
            data-orientation={orientation}
            data-visibility={visibility}
        >
            <BaseScrollArea.Viewport
                ref={setViewport}
                render={fadeBox}
                data-part="viewport"
                // The viewport scrolls, not the root, so the consumer's scroll handler goes here.
                onScroll={onScroll}
                // A named area that takes focus is a region, so a screen reader can find it and read its name.
                role={isNamed ? 'region' : undefined}
                aria-label={ariaLabel}
                aria-labelledby={ariaLabelledBy}
                // Without a tab index, the viewport takes no focus at all, so a menu holds only its rows.
                {...(focusable ? {} : { tabIndex: undefined })}
                style={VIEWPORT_STYLES[orientation]}
            >
                <BaseScrollArea.Content
                    data-part="content"
                    // Content that only scrolls down takes the viewport's width, so its text wraps or cuts off.
                    style={isVertical ? { minWidth: 0 } : undefined}
                >
                    {children}
                </BaseScrollArea.Content>
            </BaseScrollArea.Viewport>
            {bars.map((axis) => (
                <BaseScrollArea.Scrollbar
                    key={axis}
                    orientation={axis}
                    data-part="scrollbar"
                >
                    <BaseScrollArea.Thumb data-part="thumb" />
                    <ScrollArrow
                        axis={axis}
                        direction="start"
                        viewportRef={ownViewport}
                    />
                    <ScrollArrow
                        axis={axis}
                        direction="end"
                        viewportRef={ownViewport}
                    />
                </BaseScrollArea.Scrollbar>
            ))}
        </BaseScrollArea.Root>
    );
    // Base UI places the thumb from its own direction, not from the dir attribute, so an area with dir sets both.
    if (dir !== 'rtl' && dir !== 'ltr') return root;
    return <DirectionProvider direction={dir}>{root}</DirectionProvider>;
}
