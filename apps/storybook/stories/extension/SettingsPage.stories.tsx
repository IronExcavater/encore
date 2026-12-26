import { expect, spyOn, waitFor } from 'storybook/test';

import SettingsPage from '@/features/settings/SettingsPage';

import preview from '../../.storybook/preview';
import { browser } from './browser';
import { AppFrame } from './shared';

const meta = preview.meta({
    component: SettingsPage,
    render: () => (
        <AppFrame surface="popup">
            <SettingsPage />
        </AppFrame>
    ),
});

/** Before the first capture, the page says how a site gets on the list. */
export const NoSites = meta.story({
    play: async ({ canvas }) => {
        await expect(await canvas.findByText('Alt+Shift+R')).toBeVisible();
        await expect(await canvas.findByText(/^No sites yet\./)).toBeVisible();
    },
});

/** Safari opens no page for shortcuts, so the page says where to change them. */
export const NoShortcutPage = meta.story({
    beforeEach: () => {
        spyOn(browser.runtime, 'getURL').mockReturnValue(
            'safari-web-extension://encore/'
        );
    },
    play: async ({ canvas }) => {
        await expect(
            await canvas.findByText(/open the browser settings/)
        ).toBeVisible();
        await expect(
            canvas.queryByRole('button', { name: 'Change shortcut' })
        ).not.toBeInTheDocument();
    },
});

/** A person takes back the permission of one site. */
export const RemoveSite = meta.story({
    beforeEach: () => {
        const origins = ['https://app.example.com/*', 'http://localhost/*'];
        spyOn(browser.permissions, 'getAll').mockImplementation(async () => ({
            origins: [...origins],
        }));
        spyOn(browser.permissions, 'remove').mockImplementation(
            async (removed) => {
                origins.splice(origins.indexOf(removed.origins?.[0] ?? ''), 1);
                return true;
            }
        );
    },
    play: async ({ canvas, userEvent }) => {
        await userEvent.click(
            await canvas.findByRole('button', {
                name: 'Remove http://localhost',
            })
        );
        await waitFor(() =>
            expect(canvas.queryByText('http://localhost')).toBeNull()
        );
        await expect(canvas.getByText('https://app.example.com')).toBeVisible();
    },
});

/** The browser can refuse to remove a permission, so the page keeps the site and says why. */
export const FailedRemove = meta.story({
    beforeEach: () => {
        spyOn(browser.permissions, 'getAll').mockImplementation(async () => ({
            origins: ['<all_urls>'],
        }));
        spyOn(browser.permissions, 'remove').mockRejectedValue(
            new Error('You cannot remove required permissions.')
        );
    },
    play: async ({ canvas, userEvent }) => {
        await userEvent.click(
            await canvas.findByRole('button', { name: 'Remove Every site' })
        );
        const alert = await canvas.findByRole('alert');
        await waitFor(() => expect(alert).toBeVisible());
        await expect(alert).toHaveTextContent(
            'You cannot remove required permissions.'
        );
        await expect(canvas.getByText('Every site')).toBeVisible();
    },
});
