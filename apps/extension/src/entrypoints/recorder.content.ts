import { browser, type Browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';

import { clearOutlines, drawOutlines } from '@encore/capture/overlay';
import { startPicker, type Picker } from '@encore/capture/picker';
import {
    canRecord,
    startRecorder,
    type Recorder,
} from '@encore/capture/recorder';

import {
    readRecorderMessage,
    type PickEnd,
} from '@/features/capture/recorderMessages';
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
        let picker: Picker | null = null;
        let picked: Element[] = [];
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
        // The background starts the capture of a picked element, because it owns the state.
        const endPick = (element: Element | null) => {
            picker = null;
            if (element !== null) picked = [element];
            const message: PickEnd = {
                type: 'pick-end',
                isPicked: element !== null,
            };
            void browser.runtime.sendMessage(message).catch(console.error);
        };
        browser.runtime.onMessage.addListener((value, _sender, respond) => {
            const message = readRecorderMessage(value);
            if (message === null) return;
            if (message.type === 'outline') {
                // A capture never records its own outlines, and a pick draws its own, so a late step of the slider draws none.
                if (recorder?.active || picker !== null) {
                    respond(true);
                    return;
                }
                const isDrawn = drawOutlines(message.boxes, message.origin);
                if (isDrawn && message.boxes.length > 0) watchPanel();
                else releasePanel();
                respond(isDrawn);
                return;
            }
            if (message.type === 'start' || message.type === 'pick') {
                if (!canRecord()) {
                    respond(false);
                    return;
                }
                // A capture never records its own outlines.
                clearOutlines();
                releasePanel();
                picker?.stop();
                picker = null;
                if (message.type === 'pick') picker = startPicker(endPick);
                else recorder = startRecorder({ picked });
                picked = [];
                respond(true);
                return;
            }
            if (message.type === 'check') {
                respond(picker !== null || (recorder?.active ?? false));
                return;
            }
            picker?.stop();
            picker = null;
            respond(recorder?.stop() ?? null);
            recorder = null;
        });
    },
});
