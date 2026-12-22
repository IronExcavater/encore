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

test('the website has no API', async ({ request }) => {
    const response = await request.get('/api/genius/search?q=x');
    expect(response.headers()['content-type']).toContain('text/html');
});
