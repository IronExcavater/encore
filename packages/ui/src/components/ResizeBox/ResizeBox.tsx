import { GripCorner, GripHorizontal, GripVertical } from '@encore/icons';
import {
    useLayoutEffect,
    useRef,
    useState,
    type ComponentPropsWithoutRef,
    type KeyboardEvent,
    type PointerEvent,
} from 'react';
import clsx from 'clsx';
import { toCssSize, type CssLength } from '../../helpers/css';
import ScrollArea from '../ScrollArea/ScrollArea';
import {
    findAxisRange,
    findLowestStep,
    fitCorner,
    fitSize,
    keepsAspectRatio,
    mixSize,
    orderRatios,
    resolveEdges,
    type EdgeSet,
    type Edge,
    type EdgeVector,
    type Point,
    type Size,
    type SizeLimits,
} from '../../helpers/geometry';

export type HandlePlacement = 'overlap' | 'inset';

export type ResizeBoxScroll = 'none' | 'vertical' | 'horizontal' | 'both';

/** When a resize goes past an aspect ratio, the axis that the handle does not move follows it. */
export type ResizeBoxProps = Omit<
    ComponentPropsWithoutRef<'div'>,
    'onChange' | 'defaultValue'
> &
    SizeLimits & {
        /** The size in pixels, for a box that the parent controls. A new value moves the box to it. */
        value?: Size | undefined;
        /** The size in pixels at first, for a box that keeps its own size. */
        defaultValue?: Size;
        /** The edges that get a handle: `all`, `none` or a list of sides and corners. */
        edges?: EdgeSet;
        /** Show a grip icon on each handle. */
        showGrip?: boolean;
        /** How wide each handle is. */
        handleSize?: CssLength;
        /** Put the handles over the content, or in a padding around it. */
        handlePlacement?: HandlePlacement;
        /** The axes where the box shrinks past its content, and the content scrolls. */
        scroll?: ResizeBoxScroll;
        /** Arrow key step in pixels. Shift moves five steps. */
        keyStep?: number;
        /** Accessible name for each handle. */
        getHandleLabel?: (edge: Edge) => string;
        /** Called for each size change during a resize. */
        onValueChange?: (value: Size) => void;
        /** Called once when a resize ends, so the caller can save the size. */
        onValueCommitted?: (value: Size) => void;
    };

type Drag = {
    edge: EdgeVector;
    pointerId: number;
    start: Point;
    from: Size;
    limits: SizeLimits;
    last: Size;
};

const DEFAULT_SIZE: Size = { width: 320, height: 200 };

// Browsers round a size to 1/64 or 1/60 px, so a drawn size within 1/32 px is the same size.
const DRAW_TOLERANCE = 1 / 32;

const ARROW_KEYS: Record<string, Point> = {
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
};

const nameHandle = (edge: Edge) => `Resize ${edge.replace('-', ' ')}`;

/**
 * A box that a person resizes from handles on its edges, with a pointer or the arrow keys. CSS stops the box at the
 * content's smallest size and at the parent's edge, on each axis where the parent has a set size, and an aspect ratio
 * holds exactly. To let the box grow past its parent, give it `max-w-none` or `max-h-none`. To let it shrink past its
 * content, set `scroll`, and the content scrolls on that axis.
 */
export default function ResizeBox({
    value,
    defaultValue = DEFAULT_SIZE,
    minSize,
    maxSize,
    minAspectRatio,
    maxAspectRatio,
    edges = 'all',
    showGrip = true,
    handleSize = 14,
    handlePlacement = 'overlap',
    scroll = 'none',
    keyStep = 10,
    getHandleLabel = nameHandle,
    onValueChange,
    onValueCommitted,
    className,
    style,
    children,
    ...props
}: ResizeBoxProps) {
    const boxRef = useRef<HTMLDivElement>(null);
    const drag = useRef<Drag | null>(null);
    const [ownValue, setOwnValue] = useState(defaultValue);
    // The size during a resize shows at once, even when the parent sets its value later.
    const [liveSize, setLiveSize] = useState<Size | null>(null);
    const [dragEdge, setDragEdge] = useState<Edge | null>(null);
    const [commits, setCommits] = useState(0);

    const handles = resolveEdges(edges);
    const limits = orderRatios({
        minSize,
        maxSize,
        minAspectRatio,
        maxAspectRatio,
    });
    // The props can change the limits at any time, so each render fits the size again.
    const fitted = fitSize(liveSize ?? value ?? ownValue, 'width', limits);

    // The box must hold one handle, so the handle joins the limits.
    const limitsFor = (handle: HTMLElement): SizeLimits => {
        const { width, height } = handle.getBoundingClientRect();
        const thickness = Math.min(width, height);
        return {
            ...limits,
            minSize: {
                width: Math.max(limits.minSize?.width ?? 0, thickness),
                height: Math.max(limits.minSize?.height ?? 0, thickness),
            },
        };
    };

    // CSS can draw the box at another size than its value, so a resize starts from the size that shows.
    const readSize = (): Size => {
        const box = boxRef.current;
        if (!box) return fitted;
        const { width, height } = box.getBoundingClientRect();
        return { width, height };
    };

    const resize = (
        edge: EdgeVector,
        from: Size,
        delta: Point,
        resizeLimits: SizeLimits,
        last: Size
    ): Size => {
        const requested = {
            width: from.width + delta.x * edge.x,
            height: from.height + delta.y * edge.y,
        };
        // A corner moves both axes, and a side moves one axis that leads while the other follows.
        const isCorner = edge.x !== 0 && edge.y !== 0;
        const fit = (size: Size) =>
            isCorner
                ? fitCorner(size, resizeLimits)
                : fitSize(size, edge.x ? 'width' : 'height', resizeLimits);
        const box = boxRef.current;
        const next = box
            ? fitToBox(box, requested, last, fit, resizeLimits)
            : fit(requested);
        setLiveSize(next);
        onValueChange?.(next);
        return next;
    };

    const commit = (size: Size) => {
        setOwnValue(size);
        setLiveSize(null);
        setCommits((count) => count + 1);
        onValueCommitted?.(size);
    };

    // A resize writes sizes to the box, and React writes no style when its value stays, like a size the parent turns down.
    useLayoutEffect(() => {
        const box = boxRef.current;
        if (box) writeSize(box, { width: fitted.width, height: fitted.height });
    }, [commits, fitted.width, fitted.height]);

    const startDrag = (
        event: PointerEvent<HTMLDivElement>,
        edge: EdgeVector
    ) => {
        if (event.button !== 0) return;

        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        const from = readSize();
        // A popup window moves its left edge as it grows, so page coordinates move but screen coordinates do not.
        drag.current = {
            edge,
            pointerId: event.pointerId,
            start: { x: event.screenX, y: event.screenY },
            from,
            limits: limitsFor(event.currentTarget),
            last: from,
        };
        setDragEdge(edge.name);
    };

    // The delta is from the drag start, so the edge stays under the pointer after a limit.
    const moveDrag = (event: PointerEvent) => {
        const active = drag.current;
        if (active?.pointerId !== event.pointerId) return;

        const delta = {
            x: event.screenX - active.start.x,
            y: event.screenY - active.start.y,
        };
        active.last = resize(
            active.edge,
            active.from,
            delta,
            active.limits,
            active.last
        );
    };

    const endDrag = () => {
        const active = drag.current;
        if (!active) return;

        drag.current = null;
        setDragEdge(null);
        commit(active.last);
    };

    const resizeWithKey = (
        event: KeyboardEvent<HTMLDivElement>,
        edge: EdgeVector
    ) => {
        const arrow = ARROW_KEYS[event.key];
        if (!arrow) return;

        const movesEdge =
            (arrow.x !== 0 && edge.x !== 0) || (arrow.y !== 0 && edge.y !== 0);
        if (!movesEdge) return;

        event.preventDefault();
        const distance = event.shiftKey ? keyStep * 5 : keyStep;
        const delta = { x: arrow.x * distance, y: arrow.y * distance };
        const from = readSize();
        commit(resize(edge, from, delta, limitsFor(event.currentTarget), from));
    };

    return (
        <div
            {...props}
            ref={boxRef}
            className={clsx('resize-box', className)}
            data-placement={handlePlacement}
            data-scroll={scroll}
            style={{
                ...style,
                ...fitted,
                '--handle-thickness': toCssSize(handleSize),
                '--resize-max-width': toMaxLength(limits.maxSize?.width),
                '--resize-max-height': toMaxLength(limits.maxSize?.height),
            }}
        >
            <div data-part="content">
                {scroll === 'none' ? (
                    children
                ) : (
                    <ScrollArea orientation={scroll}>{children}</ScrollArea>
                )}
            </div>

            {handles.map((edge) => {
                const Grip = gripIcon(edge);
                return (
                    <div
                        key={edge.name}
                        role="separator"
                        tabIndex={0}
                        aria-label={getHandleLabel(edge.name)}
                        {...separatorAria(edge, fitted, limits)}
                        data-part="handle"
                        data-edge={edge.name}
                        data-dragging={dragEdge === edge.name || undefined}
                        onPointerDown={(event) => startDrag(event, edge)}
                        onPointerMove={moveDrag}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                        onLostPointerCapture={endDrag}
                        onKeyDown={(event) => resizeWithKey(event, edge)}
                    >
                        {showGrip && <Grip aria-hidden data-part="grip" />}
                    </div>
                );
            })}
        </div>
    );
}

// CSS has the last word on the size, so each size goes to the box first and the box keeps what CSS draws.
function fitToBox(
    box: HTMLElement,
    requested: Size,
    last: Size,
    fit: (size: Size) => Size,
    limits: SizeLimits
): Size {
    const wanted = fit(requested);
    const drawn = drawSize(box, wanted);
    if (isSameSize(drawn, wanted)) return wanted;
    // React writes no style when the size doesn't change, so the box gets the size that it keeps here.
    if (keepsAspectRatio(drawn, limits)) return writeSize(box, drawn);

    // Content can hold the box out of its ratio already, and then no size on the ratio fits, so CSS decides.
    const sizeAt = (step: number) => fit(mixSize(requested, last, step));
    if (!drawsAsIs(box, sizeAt(1))) return writeSize(box, drawn);

    // CSS broke the ratio, so the box stops at the size nearest the request that CSS draws as it is.
    const stop = sizeAt(findLowestStep((step) => drawsAsIs(box, sizeAt(step))));
    return writeSize(box, stop);
}

function drawsAsIs(box: HTMLElement, size: Size): boolean {
    return isSameSize(drawSize(box, size), size);
}

// The size goes on the box with no render, so each check of what CSS draws costs one layout.
function drawSize(box: HTMLElement, size: Size): Size {
    writeSize(box, size);
    const { width, height } = box.getBoundingClientRect();
    return { width, height: Math.max(height, readContentHeight(box)) };
}

function writeSize(box: HTMLElement, size: Size): Size {
    box.style.width = `${size.width}px`;
    box.style.height = `${size.height}px`;
    return size;
}

// Firefox ignores min-content in min-height, so there the box reads its content height at height: auto.
function readContentHeight(box: HTMLElement): number {
    if (supportsMinContentHeight(box.ownerDocument)) return 0;
    if (getComputedStyle(box).minHeight !== 'min-content') return 0;

    const { height } = box.style;
    box.style.height = 'auto';
    const content = box.getBoundingClientRect().height;
    box.style.height = height;
    return content;
}

let minContentHeight: boolean | undefined;

// The check needs a layout, so it runs once, at the first resize.
function supportsMinContentHeight(document: Document): boolean {
    if (minContentHeight !== undefined) return minContentHeight;

    const probe = document.createElement('div');
    probe.style.cssText =
        'position: absolute; visibility: hidden; height: 0; min-height: min-content';
    const content = document.createElement('div');
    content.style.height = '1px';
    probe.append(content);
    document.body.append(probe);
    minContentHeight = probe.getBoundingClientRect().height > 0;
    probe.remove();
    return minContentHeight;
}

function isSameSize(a: Size, b: Size): boolean {
    return (
        Math.abs(a.width - b.width) < DRAW_TOLERANCE &&
        Math.abs(a.height - b.height) < DRAW_TOLERANCE
    );
}

// No limit leaves the variable unset, so CSS falls back to none.
function toMaxLength(limit: number | undefined): string | undefined {
    return limit !== undefined && Number.isFinite(limit)
        ? `${limit}px`
        : undefined;
}

// Handles follow the ARIA window splitter pattern.
function separatorAria(edge: EdgeVector, size: Size, limits: SizeLimits) {
    const axis = edge.x ? 'width' : 'height';
    const [min, max] = findAxisRange(axis, limits);
    // A separator takes one value, so a corner gives its width as the value and both sides as text.
    const isCorner = edge.x !== 0 && edge.y !== 0;
    return {
        'aria-orientation': edge.x ? 'vertical' : 'horizontal',
        'aria-valuenow': Math.round(size[axis]),
        'aria-valuemin': Math.round(min),
        'aria-valuemax': Number.isFinite(max) ? Math.round(max) : undefined,
        'aria-valuetext': isCorner
            ? `${Math.round(size.width)} by ${Math.round(size.height)}`
            : undefined,
    } as const;
}

function gripIcon(edge: EdgeVector) {
    if (edge.x && edge.y) return GripCorner;
    if (edge.y) return GripHorizontal;
    return GripVertical;
}
