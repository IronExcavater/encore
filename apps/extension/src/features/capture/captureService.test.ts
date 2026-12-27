import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { closingMenuSession } from '@encore/capture/fixtures';

import { captureItem, readCapture } from '@/storage/capture';

import {
    captureService,
    checkCapture,
    endPick,
    leavePage,
} from './captureService';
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

    // Two stopped captures of one tab, which started at 1 and 2. The next one starts at 0.
    async function fakeTwoCaptures() {
        const { tab, injected } = await fakeRecorder();
        injected.resolve();
        const session = closingMenuSession({ fixed: false });
        await captureItem.setValue({
            status: 'idle',
            tabId: tab.id ?? 0,
            host: 'example.com',
            sessions: [
                { ...session, startedAt: 1 },
                { ...session, startedAt: 2 },
            ],
            error: null,
        });
        return tab.id ?? 0;
    }

    async function readStarts() {
        const { sessions } = readCapture(await captureItem.getValue());
        return sessions.map((session) => session.startedAt);
    }

    it.each([
        ['Capture again', () => captureService.captureAgain()],
        ['the shortcut', (tabId: number) => captureService.toggle(tabId)],
        ['Record', (tabId: number) => captureService.start(tabId)],
    ])('keeps the first capture after %s', async (_name, record) => {
        const tabId = await fakeTwoCaptures();

        await record(tabId);
        await captureService.stop();

        expect(await readStarts()).toEqual([1, 0]);
    });

    it('keeps both captures when a new one is lost', async () => {
        const tabId = await fakeTwoCaptures();

        await captureService.start(tabId);
        fakeBrowser.tabs.sendMessage = vi.fn(async () => {
            throw new Error('Receiving end does not exist.');
        });
        await captureService.stop();

        expect(await readStarts()).toEqual([1, 2]);
    });

    it('goes back to the tab of the last capture when one on another tab is lost', async () => {
        const tabId = await fakeTwoCaptures();
        const other = await fakeBrowser.tabs.create({
            url: 'https://example.com/b',
        });

        await captureService.start(other.id ?? 0);
        fakeBrowser.tabs.sendMessage = vi.fn(async () => {
            throw new Error('Receiving end does not exist.');
        });
        await captureService.stop();

        const state = readCapture(await captureItem.getValue());
        expect([state.tabId, state.sessions.length]).toEqual([tabId, 2]);
    });

    it('records once a person picks an element', async () => {
        const { tab, injected, sent } = await fakeRecorder();
        injected.resolve();
        await captureService.pick(tab.id ?? 0);

        await endPick(tab.id ?? 0, true);

        const state = readCapture(await captureItem.getValue());
        expect([sent, state.status]).toEqual([['pick', 'start'], 'recording']);
    });

    it('goes back to the tab of the last capture when a pick is cancelled', async () => {
        const tabId = await fakeTwoCaptures();
        const other = await fakeBrowser.tabs.create({
            url: 'https://example.com/b',
        });
        await captureService.pick(other.id ?? 0);

        await endPick(other.id ?? 0, false);

        const state = readCapture(await captureItem.getValue());
        expect([state.status, state.tabId, state.sessions.length]).toEqual([
            'idle',
            tabId,
            2,
        ]);
    });

    it('goes back to the tab of the last capture when the capture of a pick is lost', async () => {
        const tabId = await fakeTwoCaptures();
        const other = await fakeBrowser.tabs.create({
            url: 'https://example.com/b',
        });
        await captureService.pick(other.id ?? 0);
        await endPick(other.id ?? 0, true);
        fakeBrowser.tabs.sendMessage = vi.fn(async () => {
            throw new Error('Receiving end does not exist.');
        });

        await captureService.stop();

        expect(readCapture(await captureItem.getValue()).tabId).toBe(tabId);
    });

    it('records nothing when a pick ends after a person stopped it', async () => {
        const { tab, injected } = await fakeRecorder();
        injected.resolve();
        await captureService.pick(tab.id ?? 0);
        await captureService.stop();

        await endPick(tab.id ?? 0, true);

        expect(readCapture(await captureItem.getValue()).status).toBe('idle');
    });

    it('ends a pick with no error when its page goes away', async () => {
        const { tab, injected } = await fakeRecorder();
        injected.resolve();
        await captureService.pick(tab.id ?? 0);
        fakeBrowser.tabs.sendMessage = vi.fn(async () => {
            throw new Error('Receiving end does not exist.');
        });

        await checkCapture(tab.id ?? 0);

        const { status, error } = readCapture(await captureItem.getValue());
        expect([status, error]).toEqual(['idle', null]);
    });

    it('brings the captured tab to the front to capture it again', async () => {
        const tabId = await fakeTwoCaptures();
        await fakeBrowser.tabs.create({ url: 'https://other.dev/' });

        await captureService.captureAgain();

        expect(await fakeBrowser.tabs.get(tabId)).toMatchObject({
            active: true,
        });
    });

    it('gives a target its identifier back when its new name is only spaces', async () => {
        await fakeStoppedCapture();

        await captureService.rename(0, 1, '  ');

        const { sessions } = readCapture(await captureItem.getValue());
        expect(sessions[0]?.targets[1]).toEqual({
            identifier: 'div[role=dialog].column-menu',
            reason: 'popup',
        });
    });

    async function failWith(code: 'unsupported_page' | 'capture_lost') {
        await fakeStoppedCapture();
        await captureItem.setValue({
            ...readCapture(await captureItem.getValue()),
            error: { code, source: 'browser' },
        });
    }

    it('forgets that a page is unsupported once another page is in front', async () => {
        await failWith('unsupported_page');

        await leavePage();

        expect(readCapture(await captureItem.getValue()).error).toBeNull();
    });

    it('still says that a capture was lost once another page is in front', async () => {
        await failWith('capture_lost');

        await leavePage();

        expect(readCapture(await captureItem.getValue()).error?.code).toBe(
            'capture_lost'
        );
    });

    it('clears an error that a person dismisses', async () => {
        await failWith('capture_lost');

        await captureService.dismissError();

        expect(readCapture(await captureItem.getValue()).error).toBeNull();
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
