import { startRecorder } from '@encore/capture/recorder';

declare global {
    interface Window {
        /** The recorder, for the e2e tests in `e2e`. The extension's content script starts it in the same way. */
        encoreCapture: { startRecorder: typeof startRecorder };
    }
}

window.encoreCapture = { startRecorder };
