import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { closingMenuSession } from '@encore/capture/fixtures';

import { captureItem, readCapture } from '@/storage/capture';

import { captureService } from './captureService';
import type { RecorderMessage } from './recorderMessages';

describe('captureService', () => {
    beforeEach(() => {
        fakeBrowser.reset();
    });

    it('stops on a second toggle that comes before the first start ends', async () => {
        const tab = await fakeBrowser.tabs.create({
            url: 'https://example.com/a',
        });
        const injected = Promise.withResolvers<void>();
        const sent: RecorderMessage['type'][] = [];
        fakeBrowser.scripting.executeScript = vi.fn(async () => {
            await injected.promise;
            return [];
        });
        fakeBrowser.tabs.sendMessage = vi.fn(
            async (_tabId: number, message: RecorderMessage) => {
                sent.push(message.type);
                return message.type === 'stop'
                    ? closingMenuSession({ fixed: false })
                    : null;
            }
        );

        const first = captureService.toggle(tab.id ?? 0);
        const second = captureService.toggle(tab.id ?? 0);
        injected.resolve();
        await Promise.all([first, second]);

        const state = readCapture(await captureItem.getValue());
        expect([sent, state.status, state.sessions.length]).toEqual([
            ['start', 'stop'],
            'idle',
            1,
        ]);
    });
});
