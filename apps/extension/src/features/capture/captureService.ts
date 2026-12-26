import { browser } from 'wxt/browser';

import type { OutlineBox } from '@encore/capture/overlay';
import { parseSession, type Target } from '@encore/capture/session';

import { AppError } from '@/shared/AppError';
import { captureItem, readCapture, type CaptureState } from '@/storage/capture';

import type { RecorderMessage } from './recorderMessages';
import { toCaptureError } from './toCaptureError';

// WXT builds the content script `recorder.content.ts` to this path.
const RECORDER_FILE = '/content-scripts/recorder.js';
const MAX_SESSIONS = 2;

// The steps run one at a time, so a second press of the shortcut reads the state that the first one wrote.
let queue: Promise<void> = Promise.resolve();

function inTurn(step: () => Promise<void>): Promise<void> {
    const run = queue.then(step);
    queue = run.catch(() => undefined);
    return run;
}

async function readState(): Promise<CaptureState> {
    return readCapture(await captureItem.getValue());
}

// The script keeps one listener, so a second injection on the same page is safe.
async function inject(tabId: number): Promise<void> {
    await browser.scripting.executeScript({
        target: { tabId },
        files: [RECORDER_FILE],
    });
}

function sendRecorder(
    tabId: number,
    message: RecorderMessage
): Promise<unknown> {
    return browser.tabs.sendMessage(tabId, message);
}

// A failure ends the capture, and the UI shows it from the state. The sessions that stay belong to the tab before.
async function fail(error: unknown): Promise<void> {
    const { previousTabId = null, ...state } = await readState();
    await captureItem.setValue({
        ...state,
        status: 'idle',
        tabId: state.status === 'recording' ? previousTabId : state.tabId,
        error: toCaptureError(error).toInfo(),
    });
}

async function record(tabId: number): Promise<void> {
    try {
        await inject(tabId);
        const isRecording = await sendRecorder(tabId, { type: 'start' });
        // The script runs in a PDF viewer or an image too, but finds no page to record there.
        if (isRecording !== true)
            throw new AppError('unsupported_page', 'browser');
        // The script ran, so Encore may read this tab's address.
        const { url } = await browser.tabs.get(tabId);
        const { sessions, tabId: previousTabId } = await readState();
        await captureItem.setValue({
            status: 'recording',
            tabId,
            previousTabId,
            host: url === undefined ? null : new URL(url).host,
            sessions,
            error: null,
        });
    } catch (error) {
        await fail(error);
    }
}

async function start(tabId: number): Promise<void> {
    const state = await readState();
    // A capture that runs ends first, so no recorder keeps running out of reach.
    if (state.status === 'recording') await stop();
    // The start clears outlines on its own tab, so only another tab needs it here.
    else if (state.tabId !== tabId) await endOnTab(state);
    await record(tabId);
}

async function captureAgain(): Promise<void> {
    const state = await readState();
    if (state.tabId === null) return;
    // A page in the back paints no frames, so its tab comes to the front first.
    // The start says why when the tab is gone.
    await showTab(state.tabId).catch(() => undefined);
    await start(state.tabId);
}

async function showTab(tabId: number): Promise<void> {
    const tab = await browser.tabs.update(tabId, { active: true });
    if (tab !== undefined)
        await browser.windows.update(tab.windowId, { focused: true });
}

async function stop(): Promise<void> {
    const { previousTabId: _, ...state } = await readState();
    if (state.status !== 'recording' || state.tabId === null) return;
    try {
        const session = parseSession(
            await sendRecorder(state.tabId, { type: 'stop' })
        );
        await captureItem.setValue({
            ...state,
            status: 'idle',
            // The first capture shows the bug, so each new attempt takes the place of the last one.
            sessions: [...state.sessions.slice(0, MAX_SESSIONS - 1), session],
            error: null,
        });
    } catch (error) {
        await fail(error);
    }
}

async function toggle(tabId: number): Promise<void> {
    const state = await readState();
    if (state.status === 'recording') await stop();
    else await start(tabId);
}

// A running recorder stops, and the outlines of a stopped capture leave the page.
function toEndMessage(state: CaptureState): RecorderMessage | null {
    if (state.status === 'recording') return { type: 'stop' };
    const session = state.sessions.at(-1);
    if (session === undefined) return null;
    return { type: 'outline', origin: session.origin, boxes: [] };
}

// Ends the capture on its tab while the state still holds the tab's ID.
async function endOnTab(state: CaptureState): Promise<void> {
    const message = toEndMessage(state);
    if (state.tabId === null || message === null) return;
    // A tab that closed or loaded again has no script left, so its failure needs no report.
    await sendRecorder(state.tabId, message).catch(() => undefined);
}

async function clearError(): Promise<void> {
    const state = await readState();
    if (state.error !== null)
        await captureItem.setValue({ ...state, error: null });
}

async function discard(): Promise<void> {
    await endOnTab(await readState());
    await captureItem.removeValue();
}

/** The outlines of one frame, and the page that they belong to. */
export type OutlineInput = {
    tabId: number;
    /** The origin of the capture, which the tab must still show. */
    origin: string;
    boxes: OutlineBox[];
};

// A step of the slider draws again, so this reads no stored capture and injects only when the script is gone.
async function outline({ tabId, origin, boxes }: OutlineInput): Promise<void> {
    const draw = () => sendRecorder(tabId, { type: 'outline', origin, boxes });
    const drawAgain = async () => {
        await inject(tabId);
        return draw();
    };
    const isDrawn = await draw()
        .catch(drawAgain)
        .catch((error: unknown) => {
            throw toCaptureError(error);
        });
    // The page refuses outlines once the tab shows another site.
    if (isDrawn !== true) throw new AppError('page_lost', 'browser');
}

// An empty name gives the target its identifier back.
function renameTarget(
    targets: readonly Target[],
    target: number,
    name: string
): Target[] {
    return targets.map((entry, index) => {
        if (index !== target) return entry;
        const { identifier, reason } = entry;
        const trimmed = name.trim();
        return trimmed === ''
            ? { identifier, reason }
            : { identifier, reason, name: trimmed };
    });
}

async function rename(
    session: number,
    target: number,
    name: string
): Promise<void> {
    const state = await readState();
    const sessions = state.sessions.map((item, index) =>
        index === session
            ? { ...item, targets: renameTarget(item.targets, target, name) }
            : item
    );
    await captureItem.setValue({ ...state, sessions });
}

/** The capture steps that the UI calls in the background, which owns the tab and the storage. */
export const captureService = {
    toggle: (tabId: number) => inTurn(() => toggle(tabId)),
    start: (tabId: number) => inTurn(() => start(tabId)),
    captureAgain: () => inTurn(captureAgain),
    stop: () => inTurn(stop),
    discard: () => inTurn(discard),
    /** Clears the error of the last capture, once a person has read it. */
    dismissError: () => inTurn(clearError),
    /** Draws the outlines of a frame over the captured page, in place of the last ones. */
    outline: (input: OutlineInput) => inTurn(() => outline(input)),
    rename: (session: number, target: number, name: string) =>
        inTurn(() => rename(session, target, name)),
};

export type CaptureService = typeof captureService;

/** Ends the capture on a tab when its recorder is gone, because the tab closed or shows another page. */
export function checkCapture(tabId: number): Promise<void> {
    return inTurn(() => endLostCapture(tabId));
}

/** Clears an error about a page that can't be captured, once another page is in front. */
export function leavePage(): Promise<void> {
    return inTurn(async () => {
        const { error } = await readState();
        if (error?.code === 'unsupported_page') await clearError();
    });
}

async function endLostCapture(tabId: number): Promise<void> {
    const state = await readState();
    if (state.status !== 'recording' || state.tabId !== tabId) return;
    // A new route, a new hash or a frame loads in the same page, so the recorder goes on and answers.
    const isRecording = await sendRecorder(tabId, { type: 'check' }).catch(
        () => false
    );
    if (isRecording === true) return;
    await fail(new AppError('capture_lost', 'browser'));
}
