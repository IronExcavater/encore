import { expect, type Page } from '@playwright/test';

import extensionTest from './extensionTest';

// The tests can't sign in, so they put a page of a known height in place of the sign-in page.
async function showPageOf(page: Page, height: number) {
    await page.getByRole('button', { name: 'Sign in with Spotify' }).waitFor();
    await page
        .getByRole('region', { name: 'Page content' })
        .evaluate((viewport, pageHeight) => {
            const block = document.createElement('div');
            block.style.height = `${pageHeight}px`;
            viewport.firstElementChild?.replaceChildren(block);
        }, height);
}

function readHeights(page: Page) {
    return page
        .getByRole('region', { name: 'Page content' })
        .evaluate((viewport) => ({
            box: viewport.closest('[data-placement]')?.getBoundingClientRect()
                .height,
            document: document.documentElement.getBoundingClientRect().height,
            scrolls: viewport.scrollHeight > viewport.clientHeight,
        }));
}

extensionTest(
    'the popup shows the sign-in page to a person who is signed out',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await expect(
            page.getByRole('heading', { name: 'Encore', level: 1 })
        ).toBeVisible();
        await expect(page).toHaveURL(/#\/sign-in$/);
    }
);

extensionTest(
    'the sign-in page shows no app bar',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await expect(
            page.getByRole('button', { name: 'Sign in with Spotify' })
        ).toBeVisible();
        await expect(page.getByRole('banner')).toHaveCount(0);
    }
);

extensionTest(
    'the popup document takes the size that its content holds the box at',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await page
            .getByRole('button', { name: 'Sign in with Spotify' })
            .waitFor();
        // A page wider than the saved size, like a row that does not wrap, holds the box wider.
        await page
            .getByRole('region', { name: 'Page content' })
            .evaluate((viewport) => {
                const row = document.createElement('div');
                row.style.cssText = 'width: 500px; height: 1px';
                viewport.firstElementChild?.append(row);
            });

        const handle = page.getByRole('separator', { name: 'Resize left' });
        const readWidths = () =>
            handle.evaluate((element) => ({
                box: element.parentElement?.getBoundingClientRect().width,
                document:
                    document.documentElement.getBoundingClientRect().width,
            }));
        await expect.poll(readWidths).toEqual({ box: 500, document: 500 });

        await handle.focus();
        await page.keyboard.press('Shift+ArrowLeft');
        await expect.poll(readWidths).toEqual({ box: 550, document: 550 });
    }
);

extensionTest(
    'the popup stops shrinking where its page still fits',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await showPageOf(page, 300);

        await page
            .getByRole('separator', {
                name: 'Resize bottom',
                exact: true,
            })
            .focus();
        await page.keyboard.press('Shift+ArrowUp');
        await page.keyboard.press('Shift+ArrowUp');
        await page.keyboard.press('Shift+ArrowUp');
        await page.keyboard.press('Shift+ArrowUp');

        await expect
            .poll(() => readHeights(page))
            .toEqual({ box: 300, document: 300, scrolls: false });
    }
);

extensionTest(
    'a page taller than the largest popup scrolls inside it',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await showPageOf(page, 1200);

        await expect
            .poll(() => readHeights(page))
            .toEqual({ box: 600, document: 600, scrolls: true });
    }
);
