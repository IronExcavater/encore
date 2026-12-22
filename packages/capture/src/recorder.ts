import { trimTail } from './changes';
import {
    LIMIT_MS,
    MAX_TARGETS,
    NAMED_KEYS,
    pruneFrames,
    type Frame,
    type PageEvent,
    type Session,
    type Target,
    type TargetSample,
} from './session';
import { describeElement, findInteractive, isPopup } from './targets';

// A second injection of the content script finds the running recorder here, so one capture never runs twice.
const RUNNING = Symbol.for('encore.recorder');
const POPUP_SELECTOR =
    '[role=menu], [role=dialog], [role=listbox], [role=tooltip], [role=alertdialog], [popover]';
const LISTEN = { capture: true, passive: true } as const;

export type RecorderOptions = {
    /** Elements to track from the start, like the ones a person picks. */
    picked?: readonly Element[] | undefined;
    limitMs?: number | undefined;
    maxTargets?: number | undefined;
};

export type Recorder = {
    readonly active: boolean;
    /** Stops the capture and gives the session, without the quiet frames at its end. */
    stop(): Session;
};

type Holder = typeof globalThis & { [RUNNING]?: Recorder };

function round(value: number, perUnit: number): number {
    return Math.round(value * perUnit) / perUnit;
}

function isNamedKey(key: string): key is (typeof NAMED_KEYS)[number] {
    return NAMED_KEYS.some((named) => named === key);
}

// Reads one element after paint, when layout is clean, so the read costs no layout.
function readTarget(element: Element): TargetSample | null {
    if (!element.isConnected) return null;
    const box = element.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) return null;
    return {
        x: round(box.x, 10),
        y: round(box.y, 10),
        width: round(box.width, 10),
        height: round(box.height, 10),
        opacity: round(Number(getComputedStyle(element).opacity), 100),
    };
}

/** Starts a capture, or returns the one that already runs in this window. */
export function startRecorder({
    picked = [],
    limitMs = LIMIT_MS,
    maxTargets = MAX_TARGETS,
}: RecorderOptions = {}): Recorder {
    const holder = globalThis as Holder;
    const running = holder[RUNNING];
    if (running?.active) return running;

    const startedAt = Date.now();
    const start = performance.now();
    const elements: Element[] = [];
    const targets: Target[] = [];
    let frames: Frame[] = [];
    let events: PageEvent[] = [];
    let droppedTargets = 0;
    let active = true;

    const track = (
        element: Element,
        reason: Target['reason']
    ): number | null => {
        const known = elements.indexOf(element);
        if (known !== -1) return known;
        if (elements.length >= maxTargets) {
            droppedTargets++;
            return null;
        }
        elements.push(element);
        targets.push({ identifier: describeElement(element), reason });
        return elements.length - 1;
    };
    const now = () => round(performance.now() - start, 10);
    const addEvent = (event: PageEvent) => {
        events.push(event);
    };

    // The listeners only read the event, and never stop or change it, so the page acts as it would.
    const onPointerDown = (event: PointerEvent) => {
        if (!(event.target instanceof Element)) return;
        const control = findInteractive(event.target);
        const index = track(control ?? event.target, 'pointer');
        if (control && control !== event.target) track(event.target, 'pointer');
        addEvent({
            time: now(),
            type: 'pointerdown',
            target: index,
            x: event.clientX,
            y: event.clientY,
        });
    };
    const onPointerUp = (event: PointerEvent) => {
        const index =
            event.target instanceof Element
                ? elements.indexOf(event.target)
                : -1;
        addEvent({
            time: now(),
            type: 'pointerup',
            target: index === -1 ? null : index,
            x: event.clientX,
            y: event.clientY,
        });
    };
    const onKeyDown = (event: KeyboardEvent) => {
        if (!isNamedKey(event.key)) return;
        const focused = document.activeElement
            ? elements.indexOf(document.activeElement)
            : -1;
        addEvent({
            time: now(),
            type: 'key',
            target: focused === -1 ? null : focused,
            key: event.key,
        });
    };

    const findPopups = (node: Node) => {
        if (!(node instanceof Element)) return;
        if (isPopup(node)) track(node, 'popup');
        for (const popup of node.querySelectorAll(POPUP_SELECTOR))
            track(popup, 'popup');
    };
    const observer = new MutationObserver((records) => {
        for (const record of records) {
            if (record.type === 'attributes') findPopups(record.target);
            for (const node of record.addedNodes) findPopups(node);
        }
    });

    const sample = () => {
        const readStart = performance.now();
        const scroller = document.scrollingElement ?? document.documentElement;
        const time = round(readStart - start, 10);
        frames.push({
            time,
            samples: elements.map(readTarget),
            overflow: {
                x: Math.max(0, scroller.scrollWidth - scroller.clientWidth),
                y: Math.max(0, scroller.scrollHeight - scroller.clientHeight),
            },
            focus: document.activeElement
                ? describeElement(document.activeElement)
                : null,
            readMs: round(performance.now() - readStart, 1000),
        });
        if ((frames[0]?.time ?? time) < time - limitMs) {
            frames = pruneFrames(frames, time, limitMs);
            events = pruneFrames(events, time, limitMs);
        }
    };
    // A task posted from a frame runs after the browser paints it, when layout is clean.
    const channel = new MessageChannel();
    channel.port1.onmessage = sample;
    let frame = 0;
    const tick = () => {
        channel.port2.postMessage(null);
        frame = requestAnimationFrame(tick);
    };

    for (const element of picked) track(element, 'picked');
    window.addEventListener('pointerdown', onPointerDown, LISTEN);
    window.addEventListener('pointerup', onPointerUp, LISTEN);
    window.addEventListener('keydown', onKeyDown, LISTEN);
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['role', 'popover'],
    });
    frame = requestAnimationFrame(tick);

    const recorder: Recorder = {
        get active() {
            return active;
        },
        stop() {
            if (active) {
                active = false;
                cancelAnimationFrame(frame);
                channel.port1.close();
                observer.disconnect();
                window.removeEventListener(
                    'pointerdown',
                    onPointerDown,
                    LISTEN
                );
                window.removeEventListener('pointerup', onPointerUp, LISTEN);
                window.removeEventListener('keydown', onKeyDown, LISTEN);
                if (holder[RUNNING] === recorder) delete holder[RUNNING];
            }
            return trimTail({
                version: 1,
                origin: location.origin,
                startedAt,
                viewport: {
                    width: window.innerWidth,
                    height: window.innerHeight,
                },
                targets: [...targets],
                frames: [...frames],
                events: [...events],
                droppedTargets,
            });
        },
    };
    holder[RUNNING] = recorder;
    return recorder;
}
