import { trimQuiet } from './changes';
import {
    LIMIT_MS,
    MAX_SAMPLES,
    MAX_TARGETS,
    NAMED_KEYS,
    pruneFrames,
    type Frame,
    type PageEvent,
    type Session,
    type Target,
    type TargetSample,
} from './session';
import {
    describeElement,
    findInteractive,
    isPopup,
    POPUP_SELECTOR,
} from './targets';

// A second injection of the content script finds the running recorder here, so one capture never runs twice.
const RUNNING = Symbol.for('encore.recorder');
const LISTEN = { capture: true, passive: true } as const;

export type RecorderOptions = {
    /** Elements to track from the start, like the ones a person picks. */
    picked?: readonly Element[] | undefined;
    limitMs?: number | undefined;
    maxTargets?: number | undefined;
    maxSamples?: number | undefined;
};

export type Recorder = {
    readonly active: boolean;
    /** Stops the capture and gives the session, without the quiet frames before and after the action. */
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

// How far the page scrolls. A page that hides its overflow shows no scroll bar, so none can flash there.
function readOverflow(): Frame['overflow'] {
    const scroller = document.scrollingElement ?? document.documentElement;
    const root = getComputedStyle(document.documentElement);
    // The browser takes the body's overflow for the page while the root's own is visible.
    const style =
        root.overflowX === 'visible' && root.overflowY === 'visible'
            ? getComputedStyle(document.body)
            : root;
    const past = (overflow: string, size: number) =>
        overflow === 'hidden' || overflow === 'clip' ? 0 : Math.max(0, size);
    return {
        x: past(style.overflowX, scroller.scrollWidth - scroller.clientWidth),
        y: past(style.overflowY, scroller.scrollHeight - scroller.clientHeight),
    };
}

/** Whether the page has a body to watch. The browser's PDF viewer has one, but hides the document from scripts. */
export function canRecord(): boolean {
    // An SVG or XML document has no body, although its type says that it always does.
    const body: HTMLElement | null = document.body;
    return body !== null && document.contentType !== 'application/pdf';
}

/** Starts a capture, or returns the one that already runs in this window. */
export function startRecorder({
    picked = [],
    limitMs = LIMIT_MS,
    maxTargets = MAX_TARGETS,
    maxSamples = MAX_SAMPLES,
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
    const dropped = new WeakSet<Element>();
    let droppedTargets = 0;
    let active = true;

    // A popup that left the page frees its place once no kept frame or event needs it.
    const findFreeIndex = () =>
        elements.findIndex(
            (element, index) =>
                !element.isConnected &&
                frames.every((kept) => !kept.samples[index]) &&
                events.every((event) => event.target !== index)
        );

    const track = (
        element: Element,
        reason: Target['reason']
    ): number | null => {
        const known = elements.indexOf(element);
        if (known !== -1) return known;
        const index =
            elements.length < maxTargets ? elements.length : findFreeIndex();
        if (index === -1) {
            if (!dropped.has(element)) droppedTargets++;
            dropped.add(element);
            return null;
        }
        if (dropped.delete(element)) droppedTargets--;
        elements[index] = element;
        targets[index] = { identifier: describeElement(element), reason };
        return index;
    };
    // An event waits here, with its target, until the next sample reads the DOM after paint.
    const pending: (Omit<PageEvent, 'target'> & {
        element: EventTarget | null;
    })[] = [];
    const toTime = (stamp: number) => round(stamp - start, 10);

    // The listeners read only event fields, and never stop or change the event, so the page acts as it would.
    const onPointer = (event: PointerEvent) => {
        pending.push({
            time: toTime(event.timeStamp),
            type: event.type === 'pointerdown' ? 'pointerdown' : 'pointerup',
            element: event.target,
            x: event.clientX,
            y: event.clientY,
        });
    };
    // A key goes to the focused element, so the event's target is the focus.
    const onKeyDown = (event: KeyboardEvent) => {
        if (!isNamedKey(event.key)) return;
        pending.push({
            time: toTime(event.timeStamp),
            type: 'key',
            element: event.target,
            key: event.key,
        });
    };
    const findTarget = (
        type: PageEvent['type'],
        element: Element
    ): number | null => {
        if (type !== 'pointerdown') {
            const index = elements.indexOf(element);
            return index === -1 ? null : index;
        }
        const control = findInteractive(element);
        const index = track(control ?? element, 'pointer');
        if (control && control !== element) track(element, 'pointer');
        return index;
    };
    const resolveEvents = () => {
        for (const { element, ...event } of pending) {
            const target =
                element instanceof Element
                    ? findTarget(event.type, element)
                    : null;
            events.push({ ...event, target });
        }
        pending.length = 0;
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

    // A popup that is open before the capture starts makes no mutation, so the first sample looks for it.
    let isScanned = false;
    const findOpenPopups = () => {
        isScanned = true;
        for (const popup of document.body.querySelectorAll(POPUP_SELECTOR)) {
            const box = popup.getBoundingClientRect();
            if (box.width > 0 || box.height > 0) track(popup, 'popup');
        }
    };

    const sample = () => {
        const readStart = performance.now();
        resolveEvents();
        if (!isScanned) findOpenPopups();
        const time = round(readStart - start, 10);
        frames.push({
            time,
            samples: elements.map(readTarget),
            overflow: readOverflow(),
            focus: document.activeElement
                ? describeElement(document.activeElement)
                : null,
            readMs: round(performance.now() - readStart, 1000),
        });
        const maxFrames = Math.floor(maxSamples / Math.max(elements.length, 1));
        // A fast screen with many targets fills the storage before the time limit, so the oldest frames go first.
        const oldest = frames.at(-maxFrames)?.time ?? 0;
        const from = Math.max(oldest, time - limitMs);
        if ((frames[0]?.time ?? time) < from) {
            frames = pruneFrames(frames, from);
            events = pruneFrames(events, from);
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

    // A page in the back/forward cache keeps its scripts, so a lost capture would start again on return.
    const onPageHide = () => recorder.stop();

    for (const element of picked) track(element, 'picked');
    window.addEventListener('pointerdown', onPointer, LISTEN);
    window.addEventListener('pointerup', onPointer, LISTEN);
    window.addEventListener('keydown', onKeyDown, LISTEN);
    window.addEventListener('pagehide', onPageHide, LISTEN);
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['role', 'popover', 'hidden', 'open'],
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
                window.removeEventListener('pointerdown', onPointer, LISTEN);
                window.removeEventListener('pointerup', onPointer, LISTEN);
                resolveEvents();
                window.removeEventListener('keydown', onKeyDown, LISTEN);
                window.removeEventListener('pagehide', onPageHide, LISTEN);
                if (holder[RUNNING] === recorder) delete holder[RUNNING];
            }
            return trimQuiet({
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
                endTime: frames.at(-1)?.time ?? 0,
                droppedTargets,
            });
        },
    };
    holder[RUNNING] = recorder;
    return recorder;
}
