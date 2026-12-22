import { expect, test, type Page } from '@playwright/test';

import { openStory } from './openStory';

// Draws one outline over the Album options button, as the panel draws the box of a target.
async function outlineAlbumOptions(page: Page) {
    const button = page.getByRole('button', { name: 'Album options' });
    const box = await button.boundingBox();
    if (box === null) throw new Error('Album options has no box.');
    await page.evaluate(
        (outline) => {
            window.encoreCapture.drawOutlines([outline], location.origin);
        },
        { ...box, label: 'Album options' }
    );
    return box;
}

// The outlines are one open popover in the top layer, with a closed shadow root.
function countTopLayer(page: Page) {
    return page.evaluate(
        () => document.querySelectorAll(':popover-open').length
    );
}

test('an outline lets clicks through to the page', async ({ page }) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    const box = await outlineAlbumOptions(page);
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };

    const isButton = await page
        .getByRole('button', { name: 'Album options' })
        .evaluate(
            (button, { x, y }) =>
                button.contains(document.elementFromPoint(x, y)),
            centre
        );
    await page.mouse.click(centre.x, centre.y);

    expect(isButton).toBe(true);
    await expect(page.getByRole('dialog')).toBeVisible();
});

test('the outlines stay out of the accessibility tree', async ({ page }) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    const before = await page.locator('body').ariaSnapshot();
    await outlineAlbumOptions(page);

    expect(await page.locator('body').ariaSnapshot()).toBe(before);
});

test('clearing the outlines removes them', async ({ page }) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    const before = await countTopLayer(page);
    await outlineAlbumOptions(page);
    const drawn = await countTopLayer(page);
    await page.evaluate(() => window.encoreCapture.clearOutlines());

    expect([drawn, await countTopLayer(page)]).toEqual([before + 1, before]);
});

test('draws no outlines on a page of another site', async ({ page }) => {
    await openStory(page, 'bugs-closingmenu--fixed');
    const before = await countTopLayer(page);
    const isDrawn = await page.evaluate(() =>
        window.encoreCapture.drawOutlines(
            [{ x: 0, y: 0, width: 90, height: 32, label: 'Album options' }],
            'https://example.com'
        )
    );

    expect([isDrawn, await countTopLayer(page)]).toEqual([false, before]);
});
