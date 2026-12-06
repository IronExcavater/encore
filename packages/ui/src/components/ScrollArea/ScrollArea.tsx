import type { CSSProperties, ReactNode, Ref } from 'react';
import { ScrollArea as BaseScrollArea } from '@base-ui/react/scroll-area';
import clsx from 'clsx';

export type ScrollAreaProps = Omit<
    BaseScrollArea.Root.Props,
    // Base UI gives the root a presentation role, so another element there, like main, would lose its own role.
    'className' | 'style' | 'children' | 'render'
> & {
    /** The content that scrolls. */
    children: ReactNode;
    /** The axis that scrolls and gets a bar. */
    orientation?: 'vertical' | 'horizontal';
    /** When the bar shows: while the pointer is over the area or it scrolls, or only while it scrolls. */
    visibility?: 'auto' | 'scroll';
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

/**
 * An area that scrolls natively, with a thin bar of our own in place of the browser's, on Base UI's `ScrollArea`.
 * Wheel, touch, keyboard, find-in-page and `scrollIntoView` keep working.
 */
export default function ScrollArea({
    children,
    orientation = 'vertical',
    visibility = 'auto',
    focusable = true,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    viewportRef,
    className,
    style,
    onScroll,
    ...props
}: ScrollAreaProps) {
    const isVertical = orientation === 'vertical';
    const isNamed = ariaLabel !== undefined || ariaLabelledBy !== undefined;

    return (
        <BaseScrollArea.Root
            {...props}
            className={clsx('scroll-area', className)}
            style={style}
            data-orientation={orientation}
            data-visibility={visibility}
        >
            <BaseScrollArea.Viewport
                ref={viewportRef}
                data-part="viewport"
                // The viewport scrolls, not the root, so the consumer's scroll handler goes here.
                onScroll={onScroll}
                // A named area that takes focus is a region, so a screen reader can find it and read its name.
                role={isNamed ? 'region' : undefined}
                aria-label={ariaLabel}
                aria-labelledby={ariaLabelledBy}
                // Without a tab index, the viewport takes no focus at all, so a menu holds only its rows.
                {...(focusable ? {} : { tabIndex: undefined })}
                style={
                    isVertical
                        ? { overflowX: 'hidden' }
                        : { overflowY: 'hidden' }
                }
            >
                <BaseScrollArea.Content
                    data-part="content"
                    // Content that only scrolls down takes the viewport's width, so its text wraps or cuts off.
                    style={isVertical ? { minWidth: 0 } : undefined}
                >
                    {children}
                </BaseScrollArea.Content>
            </BaseScrollArea.Viewport>
            <BaseScrollArea.Scrollbar
                orientation={orientation}
                data-part="scrollbar"
            >
                <BaseScrollArea.Thumb data-part="thumb" />
            </BaseScrollArea.Scrollbar>
        </BaseScrollArea.Root>
    );
}
