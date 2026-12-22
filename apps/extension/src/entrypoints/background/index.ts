import { registerService } from '@webext-core/proxy-service';
import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

import { captureService, loseCapture } from '@/features/capture/captureService';
import { CAPTURE_SERVICE } from '@/shared/services';

const TOGGLE_COMMAND = 'toggle-capture';

async function toggleActiveTab(tabId: number | undefined): Promise<void> {
    const [active] =
        tabId === undefined
            ? await browser.tabs.query({ active: true, currentWindow: true })
            : [];
    const id = tabId ?? active?.id;
    if (id !== undefined) await captureService.toggle(id);
}

export default defineBackground(() => {
    // A message can wake the worker, so services register first in this function, before any await.
    registerService(CAPTURE_SERVICE, captureService);

    browser.commands.onCommand.addListener((command, tab) => {
        if (command !== TOGGLE_COMMAND) return;
        void toggleActiveTab(tab?.id).catch(console.error);
    });
    browser.tabs.onRemoved.addListener((tabId) => {
        void loseCapture(tabId).catch(console.error);
    });
    browser.tabs.onUpdated.addListener((tabId, change) => {
        if (change.status !== 'loading') return;
        void loseCapture(tabId).catch(console.error);
    });
});
