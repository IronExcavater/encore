import { expect, test, type Page } from '@playwright/test';

import { openStory } from './openStory';

// Draws one outline over the Album options button, as the panel draws the box of a target.
async function outlineAlbumOptions(page: Page) {
    const button = page.getByRole('button', { name: 'Album options' });
    const box = await button.boundingBox();
    if (box === null) throw new Error('Album options has no box.');
    await page.evaluate(
        (outline) => {
            window.encoreCapture.drawOutlines([outline]);
        },
        { ...box, label: 'Album options' }
    );
    return box;
}

function countShadowHosts(page: Page) {
    return page.evaluate(
        () =>
            [...document.body.querySelectorAll('*')].filter(
                (element) => element.shadowRoot !== null
            ).length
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
    const before = await countShadowHosts(page);
    await outlineAlbumOptions(page);
    const drawn = await countShadowHosts(page);
    await page.evaluate(() => window.encoreCapture.clearOutlines());

    expect([drawn, await countShadowHosts(page)]).toEqual([before + 1, before]);
});
