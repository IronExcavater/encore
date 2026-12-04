import { expect, test } from '@playwright/test';

test('the home page says what Encore does', async ({ page }) => {
    await page.goto('/');
    await expect(
        page.getByRole('heading', {
            name: 'Synced lyrics and playback, in your browser',
            level: 1,
        })
    ).toBeVisible();
});
