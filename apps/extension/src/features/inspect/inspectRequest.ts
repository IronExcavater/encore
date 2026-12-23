import { z } from 'zod';
import { browser } from 'wxt/browser';

const inspectRequestSchema = z.object({
    type: z.literal('inspect'),
    windowId: z.number(),
});

type InspectRequest = z.infer<typeof inspectRequestSchema>;

/** Asks a panel that is open in the window to show the inspector, because a browser leaves it on its page. */
export function requestInspect(windowId: number): void {
    const request: InspectRequest = { type: 'inspect', windowId };
    // With no panel open nobody answers, and a new panel starts on the inspector.
    void browser.runtime.sendMessage(request).catch(() => undefined);
}

/** Calls `showInspector` when the popup of the same window asks for the inspector. */
export function onInspectRequest(showInspector: () => void): void {
    browser.runtime.onMessage.addListener((value) => {
        const request = inspectRequestSchema.safeParse(value);
        if (!request.success) return;
        void browser.windows
            .getCurrent()
            .then(({ id }) => {
                if (id === request.data.windowId) showInspector();
            })
            .catch(console.error);
    });
}
