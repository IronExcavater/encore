import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';

import { clearOutlines, drawOutlines } from '@encore/capture/overlay';
import { startRecorder, type Recorder } from '@encore/capture/recorder';

import { readRecorderMessage } from '@/features/capture/recorderMessages';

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
        browser.runtime.onMessage.addListener((value, _sender, respond) => {
            const message = readRecorderMessage(value);
            if (message === null) return;
            if (message.type === 'outline') {
                drawOutlines(message.boxes);
                respond(null);
                return;
            }
            if (message.type === 'start') {
                // A capture never records its own outlines.
                clearOutlines();
                recorder = startRecorder();
                respond(null);
                return;
            }
            respond(recorder?.stop() ?? null);
            recorder = null;
        });
    },
});
