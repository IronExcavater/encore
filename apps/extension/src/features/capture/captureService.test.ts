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

    // The script injects when the test resolves `injected`, so a second step can queue behind the start.
    async function fakeRecorder() {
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
                    : true;
            }
        );
        return { tab, injected, sent };
    }

    it('stops on a second toggle that comes before the first start ends', async () => {
        const { tab, injected, sent } = await fakeRecorder();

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

    it('stops the recorder on a discard that comes before the start ends', async () => {
        const { tab, injected, sent } = await fakeRecorder();

        const started = captureService.start(tab.id ?? 0);
        const discarded = captureService.discard();
        injected.resolve();
        await Promise.all([started, discarded]);

        const state = readCapture(await captureItem.getValue());
        expect([sent, state.status, state.sessions.length]).toEqual([
            ['start', 'stop'],
            'idle',
            0,
        ]);
    });

    // The last capture ran on this tab, and its recorder script answers every message.
    async function fakeStoppedCapture() {
        const tab = await fakeBrowser.tabs.create({
            url: 'https://example.com/a',
        });
        const sent: RecorderMessage[] = [];
        fakeBrowser.scripting.executeScript = vi.fn(async () => []);
        fakeBrowser.tabs.sendMessage = vi.fn(
            async (_tabId: number, message: RecorderMessage) => {
                sent.push(message);
                return true;
            }
        );
        await captureItem.setValue({
            status: 'idle',
            tabId: tab.id ?? 0,
            host: 'example.com',
            sessions: [closingMenuSession({ fixed: false })],
            error: null,
        });
        return sent;
    }

    it('keeps the first capture to compare each new attempt with', async () => {
        const { tab, injected } = await fakeRecorder();
        injected.resolve();
        const first = { ...closingMenuSession({ fixed: false }), startedAt: 1 };
        const second = { ...closingMenuSession({ fixed: true }), startedAt: 2 };
        await captureItem.setValue({
            status: 'idle',
            tabId: tab.id ?? 0,
            host: 'example.com',
            sessions: [first, second],
            error: null,
        });

        await captureService.captureAgain();

        const state = readCapture(await captureItem.getValue());
        expect([
            state.status,
            state.sessions.map((session) => session.startedAt),
        ]).toEqual(['recording', [1]]);
    });

    const OUTLINE = {
        tabId: 7,
        origin: 'http://localhost:6006',
        boxes: [{ x: 495, y: 40, width: 90, height: 32, label: 'Menu' }],
    };

    it('draws outlines with no new script while the last one answers', async () => {
        const sent = await fakeStoppedCapture();

        await captureService.outline(OUTLINE);

        const { origin, boxes } = OUTLINE;
        expect(sent).toEqual([{ type: 'outline', origin, boxes }]);
        expect(fakeBrowser.scripting.executeScript).not.toHaveBeenCalled();
    });

    it('draws outlines after a reload took the script away', async () => {
        await fakeStoppedCapture();
        let isInjected = false;
        fakeBrowser.scripting.executeScript = vi.fn(async () => {
            isInjected = true;
            return [];
        });
        fakeBrowser.tabs.sendMessage = vi.fn(async () => {
            if (!isInjected) throw new Error('Receiving end does not exist.');
            return true;
        });

        await expect(captureService.outline(OUTLINE)).resolves.toBeUndefined();
    });

    it('clears the outlines of a capture that a person discards', async () => {
        const sent = await fakeStoppedCapture();

        await captureService.discard();

        expect(sent).toEqual([
            { type: 'outline', origin: 'http://localhost:6006', boxes: [] },
        ]);
    });

    it('clears the outlines on the last tab when a capture starts on another', async () => {
        await fakeStoppedCapture();
        const first = readCapture(await captureItem.getValue()).tabId;
        const other = await fakeBrowser.tabs.create({
            url: 'https://example.com/b',
        });
        const sent: [number, RecorderMessage['type']][] = [];
        fakeBrowser.tabs.sendMessage = vi.fn(
            async (tabId: number, message: RecorderMessage) => {
                sent.push([tabId, message.type]);
                return true;
            }
        );

        await captureService.start(other.id ?? 0);

        expect(sent).toEqual([
            [first, 'outline'],
            [other.id, 'start'],
        ]);
    });

    it('reports a lost page when its tab shows another site', async () => {
        await fakeStoppedCapture();
        fakeBrowser.tabs.sendMessage = vi.fn(async () => false);

        await expect(captureService.outline(OUTLINE)).rejects.toMatchObject({
            code: 'page_lost',
        });
    });
});
