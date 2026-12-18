import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type FocusEvent,
    type KeyboardEvent,
} from 'react';
import { flushSync } from 'react-dom';
import clsx from 'clsx';

import { ChevronLeft, ChevronRight, Pause, Play } from '@encore/icons';

import useReducedMotion from '../../hooks/useReducedMotion';
import Button from '../Button/Button';
import Collection, {
    type CollectionLayout,
    type CollectionProps,
} from '../Collection/Collection';
import Text from '../Text/Text';
import { findPageOffset, findPages } from './paging';

const DEFAULT_ITEM_SIZE = 160;
const DEFAULT_GAP = 12;
const VIEWPORT = ":scope > .collection > [data-part='viewport']";
// A scroll with no events for this time has ended, in a browser without scrollend.
const SETTLE_DELAY = 150;
// The inputs of a person who scrolls the shelf, which take over from a page turn.
const PERSON_INPUTS = ['wheel', 'pointerdown', 'keydown'] as const;

// A page is a number of whole items, so a carousel has no group headers between them.
export type CarouselProps<Item> = Omit<
    CollectionProps<Item>,
    'layout' | 'scroller' | 'getGroup' | 'renderGroupHeader'
> & {
    /** How the items are placed. A carousel flows across, and its items have one size, so a page holds whole items. */
    layout?:
        Omit<CollectionLayout, 'type' | 'orientation' | 'measure'> | undefined;
    /** The time between pages, in milliseconds, when the carousel turns its pages itself. Zero turns it off. */
    autoplay?: number | undefined;
};

/**
 * A shelf of items that flows across and snaps to whole items, on Collection. The Previous and Next buttons and the
 * page markers move a page at a time. With `autoplay`, the pages turn by themselves, and they stop on hover, on focus,
 * for reduced motion, and with the Pause button. `className` and `style` go to the root, and every other prop goes to
 * the Collection. A carousel needs a height.
 */
export default function Carousel<Item>({
    layout = {},
    autoplay = 0,
    className,
    style,
    ...props
}: CarouselProps<Item>) {
    const rootRef = useRef<HTMLElement>(null);
    const previousRef = useRef<HTMLButtonElement>(null);
    const nextRef = useRef<HTMLButtonElement>(null);
    const rotationRef = useRef<HTMLButtonElement>(null);
    const isReduced = useReducedMotion();
    const { itemSize = DEFAULT_ITEM_SIZE, gap = DEFAULT_GAP } = layout;
    const [view, setView] = useState({ offset: 0, maxOffset: 0, viewSize: 0 });
    // A page that a click asks for, so a second click goes on from it before the scroll ends.
    const [target, setTarget] = useState<number | null>(null);
    // The offset of the turn on its way, so the end of a turn that it replaced does not settle it.
    const aimRef = useRef<number | null>(null);
    // Only a person's pause is state, so autoplay that comes on later starts at once.
    const [isPaused, setPaused] = useState(false);
    const [isHovered, setHovered] = useState(false);
    const [hasFocus, setFocus] = useState(false);
    const pages = findPages({ ...view, itemSize, gap });
    const shown = target ?? pages.current;
    // A page turn is on its way to its page, and a rest between pages is at an end only at the end itself.
    const isFirst = target === null ? pages.isStart : target <= 0;
    const isLast = target === null ? pages.isEnd : target >= pages.count - 1;
    const isTurning =
        autoplay > 0 && !isPaused && !isHovered && !hasFocus && !isReduced;

    const goTo = (page: number) => {
        const viewport = rootRef.current?.querySelector(VIEWPORT);
        if (!viewport) return;
        const offset = findPageOffset(page, pages, view.maxOffset);
        // A scroll to where the shelf is sends no events, so it never ends. It only stops a turn that has not moved yet.
        if (Math.abs(Math.abs(viewport.scrollLeft) - offset) < 1) {
            if (target === null) return;
            viewport.scrollTo({
                left: viewport.scrollLeft,
                behavior: 'instant',
            });
            aimRef.current = null;
            setTarget(null);
            return;
        }
        aimRef.current = offset;
        // Snap turns off before the scroll starts, so the page turn starts without snap.
        flushSync(() =>
            setTarget(Math.min(pages.count - 1, Math.max(0, page)))
        );
        viewport.scrollTo({
            left: offset,
            behavior: isReduced ? 'instant' : 'smooth',
        });
    };
    // The timer reads the latest pages, so it keeps one interval while the pages change.
    const turn = useRef(() => {});
    useLayoutEffect(() => {
        turn.current = () => goTo(isLast ? 0 : shown + 1);
    });

    useEffect(() => {
        const viewport = rootRef.current?.querySelector(VIEWPORT);
        const list = viewport?.querySelector("[data-part='list']");
        if (!viewport) return;
        let frame = 0;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const read = () => {
            frame = 0;
            const offset = Math.abs(viewport.scrollLeft);
            const maxOffset = viewport.scrollWidth - viewport.clientWidth;
            setView({ offset, maxOffset, viewSize: viewport.clientWidth });
        };
        // One read for each frame, as a scroll sends many events in a frame.
        const readLater = () => {
            if (frame === 0) frame = requestAnimationFrame(read);
        };
        // A scroll that ends lets the page follow the scroll again, also when a person stops it early.
        const settle = () => {
            const aim = aimRef.current;
            // Chromium can end a turn after a new turn replaces it, and that end must not settle the new turn.
            if (
                aim !== null &&
                Math.abs(Math.abs(viewport.scrollLeft) - aim) >= 1
            )
                return;
            aimRef.current = null;
            setTarget(null);
        };
        // A person's own scroll takes over from a turn, so its end settles the turn wherever it stops.
        const release = () => {
            aimRef.current = null;
        };
        const hasScrollEnd = 'onscrollend' in viewport;
        const scroll = () => {
            readLater();
            if (hasScrollEnd) return;
            clearTimeout(timer);
            timer = setTimeout(settle, SETTLE_DELAY);
        };
        const observer = new ResizeObserver(readLater);
        observer.observe(viewport);
        if (list) observer.observe(list);
        viewport.addEventListener('scroll', scroll, { passive: true });
        if (hasScrollEnd) viewport.addEventListener('scrollend', settle);
        for (const type of PERSON_INPUTS) {
            viewport.addEventListener(type, release, { passive: true });
        }
        return () => {
            cancelAnimationFrame(frame);
            clearTimeout(timer);
            observer.disconnect();
            viewport.removeEventListener('scroll', scroll);
            viewport.removeEventListener('scrollend', settle);
            for (const type of PERSON_INPUTS) {
                viewport.removeEventListener(type, release);
            }
        };
    }, []);

    useEffect(() => {
        if (!isTurning) return;
        const timer = setInterval(() => turn.current(), autoplay);
        return () => clearInterval(timer);
    }, [isTurning, autoplay]);

    // A button that turns off loses focus, so focus goes to the button that moves the other way.
    useLayoutEffect(() => {
        const active = document.activeElement;
        if (isFirst && active === previousRef.current) nextRef.current?.focus();
        if (isLast && active === nextRef.current) previousRef.current?.focus();
    }, [isFirst, isLast]);

    // Focus on the Pause button keeps the pages turning, so a person can start them again.
    const enter = (event: FocusEvent) =>
        setFocus(event.target !== rotationRef.current);
    // The arrow keys turn the page from the focused marker, and focus follows to the marker of the new page.
    const pickByKey = (event: KeyboardEvent<HTMLElement>) => {
        const markers = [
            ...event.currentTarget.querySelectorAll<HTMLElement>(
                ':scope > [data-part="marker"]'
            ),
        ];
        const from = markers.findIndex((marker) => marker === event.target);
        const forward =
            getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1;
        const steps: Partial<Record<string, number>> = {
            ArrowRight: from + forward,
            ArrowLeft: from - forward,
            Home: 0,
            End: markers.length - 1,
        };
        const next = steps[event.key];
        if (from < 0 || next === undefined) return;
        event.preventDefault();
        const page = Math.min(markers.length - 1, Math.max(0, next));
        markers[page]?.focus();
        goTo(page);
    };

    const leave = (event: FocusEvent) => {
        if (!rootRef.current?.contains(event.relatedTarget)) setFocus(false);
    };

    return (
        <section
            ref={rootRef}
            aria-roledescription="carousel"
            aria-label={props['aria-label']}
            aria-labelledby={props['aria-labelledby']}
            data-paging={target !== null || undefined}
            className={clsx('carousel', className)}
            style={style}
            onPointerEnter={() => setHovered(true)}
            onPointerLeave={() => setHovered(false)}
            onFocus={enter}
            onBlur={leave}
        >
            <div data-part="controls">
                {/* Reduced motion turns no pages, so there is nothing to pause. */}
                {autoplay > 0 && !isReduced && (
                    <Button
                        ref={rotationRef}
                        variant="tertiary"
                        size="small"
                        icon={
                            isPaused ? (
                                <Play aria-hidden />
                            ) : (
                                <Pause aria-hidden />
                            )
                        }
                        aria-label={
                            isPaused ? 'Turn pages' : 'Stop turning pages'
                        }
                        onClick={() => setPaused(!isPaused)}
                    />
                )}
                <Button
                    ref={previousRef}
                    variant="tertiary"
                    size="small"
                    icon={<ChevronLeft aria-hidden />}
                    aria-label="Previous page"
                    disabled={isFirst}
                    onClick={() => goTo(shown - 1)}
                />
                <Button
                    ref={nextRef}
                    variant="tertiary"
                    size="small"
                    icon={<ChevronRight aria-hidden />}
                    aria-label="Next page"
                    disabled={isLast}
                    onClick={() => goTo(shown + 1)}
                />
            </div>
            <Collection
                {...props}
                snap
                layout={{
                    ...layout,
                    itemSize,
                    gap,
                    type: 'list',
                    orientation: 'horizontal',
                }}
            />
            {pages.count > 1 && (
                <nav
                    data-part="markers"
                    aria-label="Pages"
                    onKeyDown={pickByKey}
                >
                    {Array.from({ length: pages.count }, (_, page) => (
                        <button
                            key={page}
                            type="button"
                            data-part="marker"
                            aria-label={`Page ${page + 1}`}
                            aria-current={page === shown || undefined}
                            // Tab reaches the marker in view, and the arrow keys move among the markers.
                            tabIndex={page === shown ? 0 : -1}
                            onClick={() => goTo(page)}
                        />
                    ))}
                </nav>
            )}
            {/* A page that turns by itself would talk over the page, so the status is quiet while the pages turn. */}
            <Text
                render={
                    <p role="status" aria-live={isTurning ? 'off' : 'polite'} />
                }
                className="sr-only"
            >
                {`Page ${shown + 1} of ${pages.count}`}
            </Text>
        </section>
    );
}
