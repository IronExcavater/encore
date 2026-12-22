import { browser } from 'wxt/browser';

import { parseSession } from '@encore/capture/session';

import { captureItem, readCapture, type CaptureState } from '@/storage/capture';

import type { RecorderMessage } from './recorderMessages';
import { toCaptureError } from './toCaptureError';

// WXT builds the content script `recorder.content.ts` to this path.
const RECORDER_FILE = '/content-scripts/recorder.js';
const MAX_SESSIONS = 2;

async function readState(): Promise<CaptureState> {
    return readCapture(await captureItem.getValue());
}

function sendRecorder(
    tabId: number,
    message: RecorderMessage
): Promise<unknown> {
    return browser.tabs.sendMessage(tabId, message);
}

// A failure ends the capture, and the UI shows it from the state.
async function fail(error: unknown): Promise<void> {
    const state = await readState();
    await captureItem.setValue({
        ...state,
        status: 'idle',
        error: toCaptureError(error).toInfo(),
    });
}

async function record(
    tabId: number,
    sessions: CaptureState['sessions']
): Promise<void> {
    try {
        await browser.scripting.executeScript({
            target: { tabId },
            files: [RECORDER_FILE],
        });
        await sendRecorder(tabId, { type: 'start' });
        // The script ran, so Encore may read this tab's address.
        const { url } = await browser.tabs.get(tabId);
        await captureItem.setValue({
            status: 'recording',
            tabId,
            host: url === undefined ? null : new URL(url).host,
            sessions,
            error: null,
        });
    } catch (error) {
        await fail(error);
    }
}

async function start(tabId: number): Promise<void> {
    await record(tabId, []);
}

async function captureAgain(): Promise<void> {
    const state = await readState();
    if (state.tabId === null) return;
    await record(state.tabId, state.sessions.slice(-1));
}

async function stop(): Promise<void> {
    const state = await readState();
    if (state.status !== 'recording' || state.tabId === null) return;
    try {
        const session = parseSession(
            await sendRecorder(state.tabId, { type: 'stop' })
        );
        await captureItem.setValue({
            ...state,
            status: 'idle',
            sessions: [...state.sessions, session].slice(-MAX_SESSIONS),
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

async function discard(): Promise<void> {
    await captureItem.removeValue();
}

async function rename(
    session: number,
    target: number,
    name: string
): Promise<void> {
    const state = await readState();
    const sessions = state.sessions.map((item, index) =>
        index !== session
            ? item
            : {
                  ...item,
                  targets: item.targets.map((entry, entryIndex) =>
                      entryIndex === target ? { ...entry, name } : entry
                  ),
              }
    );
    await captureItem.setValue({ ...state, sessions });
}

/** The capture steps that the UI calls in the background, which owns the tab and the storage. */
export const captureService = {
    toggle,
    start,
    captureAgain,
    stop,
    discard,
    rename,
};

export type CaptureService = typeof captureService;

/** Ends a capture whose page closed or loaded again, because its recorder is gone. */
export async function loseCapture(tabId: number): Promise<void> {
    const state = await readState();
    if (state.status !== 'recording' || state.tabId !== tabId) return;
    await captureItem.setValue({
        ...state,
        status: 'idle',
        error: { code: 'capture_lost', source: 'browser' },
    });
}
