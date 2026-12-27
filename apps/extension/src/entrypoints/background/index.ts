import { registerService } from '@webext-core/proxy-service';
import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

import {
    captureService,
    checkCapture,
    endPick,
    leavePage,
} from '@/features/capture/captureService';
import { readPickEnd } from '@/features/capture/recorderMessages';
import { captureItem, readCapture, type CaptureState } from '@/storage/capture';
import { CAPTURE_SERVICE } from '@/shared/services';

const TOGGLE_COMMAND = 'toggle-capture';

// The shortcut opens no page of Encore, so the toolbar shows whether a capture runs or failed.
async function showBadge({ status, error }: CaptureState): Promise<void> {
    const idle = error === null ? '' : '!';
    await browser.action.setBadgeText({
        text: status === 'recording' ? 'REC' : idle,
    });
}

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

    captureItem.watch((value) => {
        void showBadge(readCapture(value)).catch(console.error);
    });
    browser.commands.onCommand.addListener((command, tab) => {
        if (command !== TOGGLE_COMMAND) return;
        void toggleActiveTab(tab?.id).catch(console.error);
    });
    browser.runtime.onMessage.addListener((value, sender) => {
        const message = readPickEnd(value);
        if (message === null || sender.tab?.id === undefined) return;
        void endPick(sender.tab.id, message.isPicked).catch(console.error);
    });
    browser.tabs.onActivated.addListener(() => {
        void leavePage().catch(console.error);
    });
    browser.tabs.onRemoved.addListener((tabId) => {
        void checkCapture(tabId).catch(console.error);
    });
    // The old page can still answer when a load starts, so the end of a load counts too.
    browser.tabs.onUpdated.addListener((tabId, change, tab) => {
        if (change.status === undefined) return;
        if (change.status === 'loading' && tab.active)
            void leavePage().catch(console.error);
        void checkCapture(tabId).catch(console.error);
    });
});
