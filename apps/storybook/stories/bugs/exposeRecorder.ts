import { clearOutlines, drawOutlines } from '@encore/capture/overlay';
import { startRecorder } from '@encore/capture/recorder';

declare global {
    interface Window {
        /** The recorder and the outlines, for the e2e tests in `e2e`. The extension's content script uses them in the same way. */
        encoreCapture: {
            startRecorder: typeof startRecorder;
            drawOutlines: typeof drawOutlines;
            clearOutlines: typeof clearOutlines;
        };
    }
}

window.encoreCapture = { startRecorder, drawOutlines, clearOutlines };
