import { expect, test, type Page } from '@playwright/test';

import { findFindings } from '@encore/capture/changes';
import { writeReport } from '@encore/capture/report';
import type { Session } from '@encore/capture/session';

import { openStory } from './openStory';

// The recorder samples after paint, so three frames give it a sample of the page with the menu gone.
function waitFrames(page: Page) {
    return page.evaluate(
        () =>
            new Promise((resolve) => {
                let left = 3;
                const step = () =>
                    --left === 0 ? resolve(null) : requestAnimationFrame(step);
                requestAnimationFrame(step);
            })
    );
}

async function captureMoveRight(page: Page): Promise<Session> {
    await page.evaluate(() => {
        window.encoreCapture.startRecorder();
    });
    await page.getByRole('button', { name: 'Added options' }).click();
    await page.getByRole('button', { name: 'Move right' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await waitFrames(page);
    return page.evaluate(() => window.encoreCapture.startRecorder().stop());
}

function findMenu(session: Session): number {
    return session.targets.findIndex((target) =>
        target.identifier.includes('[role=dialog]')
    );
}

test('finds the closing menu that moves 90 px', async ({ page }) => {
    await openStory(page, 'bugs-closingmenu--broken');
    const session = await captureMoveRight(page);
    const findings = findFindings(session);

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
        kind: 'moved-while-closing',
        target: findMenu(session),
        edge: 'left',
    });
    const [finding] = findings;
    if (finding?.kind !== 'moved-while-closing')
        throw new Error('The capture has a move.');
    const moved = finding.to - finding.from;
    expect(Math.abs(moved - 90)).toBeLessThanOrEqual(1);
});

// The story leaves the panel open, so it closes first and opens again while the recorder runs.
async function captureOpenPanel(page: Page, watchMs = 0): Promise<Session> {
    await page.getByRole('button', { name: 'Close panel' }).click();
    await page.evaluate(() => {
        window.encoreCapture.startRecorder();
    });
    await waitFrames(page);
    await page.getByRole('button', { name: 'Open panel' }).click();
    for (let turn = 0; turn < 3; turn++) await waitFrames(page);
    await page.waitForTimeout(watchMs);
    return page.evaluate(() => window.encoreCapture.startRecorder().stop());
}

test('finds the page that overflows for three frames', async ({ page }) => {
    await page.goto(
        '/iframe.html?id=bugs-scrollbarflash--broken&viewMode=story'
    );

    // On a busy machine a sample can run a frame late and read the next step, so the test captures again.
    await expect(async () => {
        expect(findFindings(await captureOpenPanel(page))).toMatchObject([
            { kind: 'brief-overflow', axis: 'y', amounts: [8, 8, 4] },
        ]);
    }).toPass();
});

test('finds no overflow when the panel always fits', async ({ page }) => {
    await page.goto(
        '/iframe.html?id=bugs-scrollbarflash--fixed&viewMode=story'
    );

    expect(findFindings(await captureOpenPanel(page))).toEqual([]);
});

for (const element of ['html', 'body'])
    test(`finds no overflow on a page whose ${element} hides it`, async ({
        page,
    }) => {
        await page.goto(
            '/iframe.html?id=bugs-scrollbarflash--broken&viewMode=story'
        );
        await page.getByRole('button', { name: 'Close panel' }).waitFor();
        await page.addStyleTag({
            content: `${element} { overflow: hidden !important }`,
        });

        const session = await captureOpenPanel(page);
        expect(session.frames.length).toBeGreaterThan(1);
        expect(findFindings(session)).toEqual([]);
    });

test('compares the overflow with a second capture that has none', async ({
    page,
}) => {
    let before: Session | undefined;
    await page.goto(
        '/iframe.html?id=bugs-scrollbarflash--broken&viewMode=story'
    );
    await expect(async () => {
        before = await captureOpenPanel(page);
        expect(findFindings(before)).toHaveLength(1);
    }).toPass();
    await page.goto(
        '/iframe.html?id=bugs-scrollbarflash--fixed&viewMode=story'
    );

    // A busy machine can stretch the first flash, and the second capture has to watch for as long.
    const after = await captureOpenPanel(page, before?.endTime);
    expect(writeReport(after, { before })).toContain('after 0 px throughout');
});

test('finds no move when the menu holds its place', async ({ page }) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    const session = await captureMoveRight(page);
    const menu = findMenu(session);
    const lefts = session.frames.flatMap(
        (frame) => frame.samples[menu]?.x ?? []
    );

    expect(findFindings(session)).toEqual([]);
    expect(lefts.length).toBeGreaterThan(1);
    expect(Math.max(...lefts) - Math.min(...lefts)).toBeLessThanOrEqual(1);
});

test('compares the closing menu with a second capture that holds its place', async ({
    page,
}) => {
    await openStory(page, 'bugs-closingmenu--broken');
    const before = await captureMoveRight(page);
    await openStory(page, 'bugs-closingmenu--fixed');
    const report = writeReport(await captureMoveRight(page), { before });

    expect(report).toMatch(/after \d+ px throughout/);
    expect(report).not.toContain('Only in the second capture');
});

test('finds the move of a menu that is open when the capture starts', async ({
    page,
}) => {
    await openStory(page, 'bugs-closingmenu--broken');
    await page.getByRole('button', { name: 'Added options' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.evaluate(() => {
        window.encoreCapture.startRecorder();
    });
    await waitFrames(page);
    await page.getByRole('button', { name: 'Move right' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await waitFrames(page);
    const session = await page.evaluate(() =>
        window.encoreCapture.startRecorder().stop()
    );

    expect(findFindings(session)).toMatchObject([
        { target: findMenu(session), edge: 'left' },
    ]);
});

test('tracks a native dialog that opens', async ({ page }) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    await page.evaluate(() => {
        window.encoreCapture.startRecorder();
        const dialog = document.createElement('dialog');
        dialog.append('Saved');
        document.body.append(dialog);
        dialog.show();
    });
    await waitFrames(page);
    const session = await page.evaluate(() =>
        window.encoreCapture.startRecorder().stop()
    );
    const dialog = session.targets.findIndex(
        (target) => target.identifier === 'dialog'
    );

    expect(session.targets[dialog]?.reason).toBe('popup');
    expect(session.frames.at(-1)?.samples[dialog]).not.toBeNull();
});

test('counts a popup past the limit once', async ({ page }) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    await page.evaluate(() => {
        window.encoreCapture.startRecorder({ maxTargets: 1 });
        for (const label of ['First', 'Second']) {
            const popup = document.createElement('div');
            popup.role = 'tooltip';
            popup.ariaLabel = label;
            popup.append(label);
            document.body.append(popup);
        }
    });
    for (let turn = 0; turn < 3; turn++) {
        await page
            .getByRole('tooltip', { name: 'Second', includeHidden: true })
            .evaluate((popup) => popup.toggleAttribute('hidden'));
        await waitFrames(page);
    }
    const session = await page.evaluate(() =>
        window.encoreCapture.startRecorder().stop()
    );

    expect(session.droppedTargets).toBe(1);
});

test('tracks a new popup in place of one that left long ago', async ({
    page,
}) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    await page.evaluate(() => {
        window.encoreCapture.startRecorder({ maxTargets: 1, limitMs: 20 });
    });
    for (const name of ['old', 'new']) {
        await page.evaluate((className) => {
            document.querySelector('[role=tooltip]')?.remove();
            // A capture keeps 20 ms of frames, so the old popup has to be gone for longer.
            setTimeout(() => {
                const popup = document.createElement('div');
                popup.role = 'tooltip';
                popup.className = className;
                popup.append(className);
                document.body.append(popup);
            }, 200);
        }, name);
        await expect(page.getByRole('tooltip')).toHaveText(name);
        await waitFrames(page);
    }
    const session = await page.evaluate(() =>
        window.encoreCapture.startRecorder().stop()
    );

    expect(session.targets).toEqual([
        { identifier: 'div[role=tooltip].new', reason: 'popup' },
    ]);
    expect(session.droppedTargets).toBe(0);
});

test('drops the oldest frames when it keeps too many boxes', async ({
    page,
}) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    await page.getByRole('button', { name: 'Added options' }).click();
    await page.evaluate(() => {
        window.encoreCapture.startRecorder({ maxSamples: 5 });
    });
    for (let turn = 0; turn < 3; turn++) await waitFrames(page);
    await page.getByRole('button', { name: 'Move right' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await waitFrames(page);
    const session = await page.evaluate(() =>
        window.encoreCapture.startRecorder().stop()
    );

    expect(session.frames.length).toBeGreaterThan(0);
    expect(session.frames.length).toBeLessThanOrEqual(5);
    expect(session.frames[0]?.time).toBeGreaterThan(0);
});

test('reads only event fields in its listeners', async ({ page }) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    const reads = await page
        .getByRole('button', { name: 'Added options' })
        .evaluate((button) => {
            const names: string[] = [];
            let counting = false;
            const spy = (target: object, name: string) => {
                const descriptor = Object.getOwnPropertyDescriptor(
                    target,
                    name
                );
                if (!descriptor) throw new Error(`${name} has no descriptor.`);
                const isMethod = 'value' in descriptor;
                const read: (...args: unknown[]) => unknown = isMethod
                    ? descriptor.value
                    : descriptor.get;
                const counted = function (this: unknown, ...args: unknown[]) {
                    if (counting) names.push(name);
                    return read.apply(this, args);
                };
                Object.defineProperty(
                    target,
                    name,
                    isMethod
                        ? { ...descriptor, value: counted }
                        : { ...descriptor, get: counted }
                );
                return () => Object.defineProperty(target, name, descriptor);
            };
            window.encoreCapture.startRecorder();
            // The recorder's listener runs first on window, so this one ends the count before the page's own listeners.
            const endCount = () => {
                counting = false;
            };
            window.addEventListener('pointerdown', endCount, true);
            window.addEventListener('keydown', endCount, true);
            const restores = [
                ...[
                    'closest',
                    'getAttribute',
                    'hasAttribute',
                    'matches',
                    'getBoundingClientRect',
                ].map((name) => spy(Element.prototype, name)),
                ...['id', 'tagName', 'classList'].map((name) =>
                    spy(Element.prototype, name)
                ),
                spy(Document.prototype, 'activeElement'),
            ];
            counting = true;
            button.dispatchEvent(
                new PointerEvent('pointerdown', { bubbles: true })
            );
            counting = true;
            button.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
            );
            counting = false;
            for (const restore of restores) restore();
            window.removeEventListener('pointerdown', endCount, true);
            window.removeEventListener('keydown', endCount, true);
            window.encoreCapture.startRecorder().stop();
            return names;
        });

    expect(reads).toEqual([]);
});

test('keeps no text of the page in a session', async ({ page }) => {
    await openStory(page, 'bugs-closingmenu--broken');
    const json = JSON.stringify(await captureMoveRight(page));

    for (const text of [
        'Move right',
        'Album',
        'Column menu',
        'Hold the place',
    ]) {
        expect(json).not.toContain(text);
    }
});

// Playwright turns off the back/forward cache, so the test sends the event that a cached page gets.
test('stops when its page goes into the back/forward cache', async ({
    page,
}) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    const isActive = await page.evaluate(() => {
        const recorder = window.encoreCapture.startRecorder();
        window.dispatchEvent(
            new PageTransitionEvent('pagehide', { persisted: true })
        );
        return recorder.active;
    });

    expect(isActive).toBe(false);
});

test('runs one recorder when it starts twice', async ({ page }) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    const isSame = await page.evaluate(() => {
        const first = window.encoreCapture.startRecorder();
        return first === window.encoreCapture.startRecorder();
    });
    await waitFrames(page);
    const session = await page.evaluate(() =>
        window.encoreCapture.startRecorder().stop()
    );
    const times = session.frames.map((frame) => frame.time);

    expect(isSame).toBe(true);
    expect(
        times.every(
            (time, index) => index === 0 || time > (times[index - 1] ?? 0)
        )
    ).toBe(true);
});

test('does not add a layout to a frame', async ({ page }) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const countLayouts = async () => {
        const { metrics } = await cdp.send('Performance.getMetrics');
        return (
            metrics.find((metric) => metric.name === 'LayoutCount')?.value ?? 0
        );
    };
    // The page writes a width in each frame and again after paint, so a read at any other time forces a layout.
    const runPage = async () => {
        const before = await countLayouts();
        await page.evaluate(
            () =>
                new Promise((resolve) => {
                    const box = document.createElement('div');
                    document.body.append(box);
                    const channel = new MessageChannel();
                    channel.port1.onmessage = () => {
                        box.style.width = '120px';
                    };
                    let frame = 0;
                    const step = () => {
                        box.style.width = `${100 + (frame % 2)}px`;
                        channel.port2.postMessage(null);
                        if (++frame < 60) {
                            requestAnimationFrame(step);
                            return;
                        }
                        box.remove();
                        channel.port1.close();
                        resolve(null);
                    };
                    requestAnimationFrame(step);
                })
        );
        return (await countLayouts()) - before;
    };

    const off = await runPage();
    await page
        .getByRole('button', { name: 'Album options' })
        .evaluate((button) => {
            window.encoreCapture.startRecorder({ picked: [button] });
        });
    const on = await runPage();
    const session = await page.evaluate(() =>
        window.encoreCapture.startRecorder().stop()
    );
    const costs = session.frames.map((frame) => frame.readMs);
    const mean =
        costs.reduce((sum, cost) => sum + cost, 0) / Math.max(costs.length, 1);
    test.info().annotations.push({
        type: 'recorder cost',
        description: `mean ${mean.toFixed(3)} ms, max ${Math.max(0, ...costs).toFixed(3)} ms over ${costs.length} frames`,
    });

    expect(off).toBeGreaterThanOrEqual(60);
    expect(on).toBeLessThanOrEqual(off + 2);
});
