import { expect, type BrowserContext, type Page } from '@playwright/test';

import extensionTest from './extensionTest';
import storeTokens from './storeTokens';

const PLAYER_URL = 'https://api.spotify.com/v1/me/player';

// A state in the shape of Spotify's reference, with every field that its schema needs.
const PLAYING = {
    is_playing: true,
    progress_ms: 44_272,
    timestamp: 1_765_900_000_000,
    currently_playing_type: 'track',
    device: {
        id: 'd1',
        name: 'Kitchen speaker',
        type: 'Speaker',
        is_active: true,
    },
    item: {
        type: 'track',
        id: '11dFghVXANMlKmJXsNCbNl',
        uri: 'spotify:track:11dFghVXANMlKmJXsNCbNl',
        name: 'Feel This Moment',
        duration_ms: 229_506,
        artists: [{ name: 'Pitbull' }, { name: 'Christina Aguilera' }],
        album: {
            album_type: 'album',
            total_tracks: 12,
            external_urls: {},
            href: 'https://api.spotify.com/v1/albums/4aawyAB9vmqN3uQ7FjRGTy',
            id: '4aawyAB9vmqN3uQ7FjRGTy',
            images: [],
            name: 'Global Warming',
            release_date: '2012-11-16',
            release_date_precision: 'day',
            type: 'album',
            uri: 'spotify:album:4aawyAB9vmqN3uQ7FjRGTy',
            artists: [{ name: 'Pitbull' }],
        },
    },
};

async function routePlayer(context: BrowserContext, state: object | null) {
    await context.route(PLAYER_URL, (route) =>
        state === null
            ? route.fulfill({ status: 204 })
            : route.fulfill({ json: state })
    );
}

async function openSignedIn(page: Page, extensionId: string) {
    await page.goto(`chrome-extension://${extensionId}/popup.html`);
    await storeTokens(
        page,
        'user-read-private user-read-playback-state user-modify-playback-state'
    );
    await page.reload();
}

extensionTest.beforeEach(async ({ context }) => {
    // The test token is not real, so only the routes that a test adds reach an answer.
    await context.route('https://api.spotify.com/**', (route) => route.abort());
});

extensionTest(
    'the playback bar shows the track that plays on another device',
    async ({ context, page, extensionId }) => {
        await routePlayer(context, PLAYING);
        await openSignedIn(page, extensionId);

        const bar = page.getByRole('region', { name: 'Playback' });
        await expect(bar.getByText('Feel This Moment')).toBeVisible();
        await expect(
            bar.getByText('Pitbull, Christina Aguilera')
        ).toBeVisible();
        await expect(bar.getByRole('button', { name: 'Pause' })).toBeEnabled();
    }
);

extensionTest(
    'the playback bar says when nothing is playing',
    async ({ context, page, extensionId }) => {
        await routePlayer(context, null);
        await openSignedIn(page, extensionId);

        const bar = page.getByRole('region', { name: 'Playback' });
        await expect(bar.getByText('Nothing is playing')).toBeVisible();
        await expect(bar.getByRole('button')).toHaveCount(0);
    }
);

extensionTest(
    'pause asks Spotify to pause and shows play at once',
    async ({ context, page, extensionId }) => {
        await routePlayer(context, PLAYING);
        // Spotify pauses, so the next poll reads a paused state.
        await context.route(`${PLAYER_URL}/pause`, async (route) => {
            await routePlayer(context, { ...PLAYING, is_playing: false });
            await route.fulfill({ status: 204 });
        });
        await openSignedIn(page, extensionId);
        const bar = page.getByRole('region', { name: 'Playback' });

        const request = context.waitForEvent('request', (sent) =>
            sent.url().startsWith(`${PLAYER_URL}/pause`)
        );
        await bar.getByRole('button', { name: 'Pause' }).click();
        expect((await request).method()).toBe('PUT');
        await expect(bar.getByRole('button', { name: 'Play' })).toBeVisible();
    }
);

extensionTest(
    'a free account sees why the controls are off',
    async ({ context, page, extensionId }) => {
        await routePlayer(context, PLAYING);
        await context.route(`${PLAYER_URL}/pause`, (route) =>
            route.fulfill({
                status: 403,
                json: {
                    error: {
                        status: 403,
                        message: 'Player command failed: Premium required',
                        reason: 'PREMIUM_REQUIRED',
                    },
                },
            })
        );
        await openSignedIn(page, extensionId);
        const bar = page.getByRole('region', { name: 'Playback' });

        await bar.getByRole('button', { name: 'Pause' }).click();
        await expect(
            bar.getByText(
                'Spotify Premium is needed to control playback from Encore.'
            )
        ).toBeVisible();
        await expect(bar.getByRole('button', { name: 'Pause' })).toBeDisabled();
    }
);

extensionTest(
    'a sign-in without the playback permission offers to review it',
    async ({ page, extensionId }) => {
        await page.goto(`chrome-extension://${extensionId}/popup.html`);
        await storeTokens(page, 'user-read-private');
        await page.reload();

        const bar = page.getByRole('region', { name: 'Playback' });
        await expect(bar.getByText('See what plays here')).toBeVisible();
        await bar.getByRole('button', { name: 'Review permissions' }).click();
        await expect(
            page.getByRole('dialog', { name: 'Allow new permissions' })
        ).toBeVisible();
    }
);
