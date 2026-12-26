import { browser, type Browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';

import { clearOutlines, drawOutlines } from '@encore/capture/overlay';
import {
    canRecord,
    startRecorder,
    type Recorder,
} from '@encore/capture/recorder';

import { readRecorderMessage } from '@/features/capture/recorderMessages';
import { OUTLINES_PORT } from '@/shared/services';

// Each start injects this script again, so the page keeps one listener.
const LISTENING = Symbol.for('encore.recorder.listening');

type Holder = typeof globalThis & { [LISTENING]?: boolean };

export default defineContentScript({
    // The background injects it on a tab that a person allowed, so it adds no host permission.
    registration: 'runtime',
    // A post to the page's window can reach the page's own listeners.
    noScriptStartedPostMessage: true,
    main() {
        const holder = globalThis as Holder;
        if (holder[LISTENING]) return;
        holder[LISTENING] = true;
        let recorder: Recorder | null = null;
        let panel: Browser.runtime.Port | null = null;
        // The outlines stay only while an inspector holds the port, so a closed inspector leaves none.
        const watchPanel = () => {
            if (panel !== null) return;
            panel = browser.runtime.connect({ name: OUTLINES_PORT });
            panel.onDisconnect.addListener(() => {
                panel = null;
                clearOutlines();
            });
        };
        const releasePanel = () => {
            panel?.disconnect();
            panel = null;
        };
        browser.runtime.onMessage.addListener((value, _sender, respond) => {
            const message = readRecorderMessage(value);
            if (message === null) return;
            if (message.type === 'outline') {
                // A capture never records its own outlines, so a late step of the slider draws none.
                if (recorder?.active) {
                    respond(true);
                    return;
                }
                const isDrawn = drawOutlines(message.boxes, message.origin);
                if (isDrawn && message.boxes.length > 0) watchPanel();
                else releasePanel();
                respond(isDrawn);
                return;
            }
            if (message.type === 'start') {
                if (!canRecord()) {
                    respond(false);
                    return;
                }
                // A capture never records its own outlines.
                clearOutlines();
                releasePanel();
                recorder = startRecorder();
                respond(true);
                return;
            }
            if (message.type === 'check') {
                respond(recorder?.active ?? false);
                return;
            }
            respond(recorder?.stop() ?? null);
            recorder = null;
        });
    },
});
