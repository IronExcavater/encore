import { expect, type Page } from '@playwright/test';

/** Opens a ClosingMenu story once its play function has moved Album right and closed the menu. */
export async function openStory(page: Page, id: string): Promise<void> {
    await page.goto(`/iframe.html?id=${id}&viewMode=story`);
    await expect(
        page.getByRole('button', { name: / options$/ }).last()
    ).toHaveAccessibleName('Album options');
    await expect(page.getByRole('dialog')).toHaveCount(0);
}
