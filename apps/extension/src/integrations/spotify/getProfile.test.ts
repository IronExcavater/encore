import { describe, expect, it } from 'vitest';

import { toProfile } from './getProfile';

describe('toProfile', () => {
    it('uses the account ID as the lasting ID', () => {
        const profile = toProfile({
            account_id: 'aB3dE5fG7h',
            id: 'nicla',
            display_name: 'Niclas',
        });
        expect(profile.accountId).toBe('aB3dE5fG7h');
    });

    it('gives no lasting ID when Spotify sends no account ID', () => {
        const profile = toProfile({ id: 'nicla', display_name: 'Niclas' });
        expect(profile.accountId).toBeNull();
    });

    it('shows the user ID when the display name is null', () => {
        const profile = toProfile({ id: 'nicla', display_name: null });
        expect(profile.name).toBe('nicla');
    });

    it('picks the smallest image whatever the order', () => {
        const profile = toProfile({
            id: 'nicla',
            images: [
                { url: 'https://i.scdn.co/image/300', width: 300, height: 300 },
                { url: 'https://i.scdn.co/image/64', width: 64, height: 64 },
            ],
        });
        expect(profile.imageUrl).toBe('https://i.scdn.co/image/64');
    });

    it('takes an image with no width when it is the only one', () => {
        const profile = toProfile({
            id: 'nicla',
            images: [
                {
                    url: 'https://i.scdn.co/image/any',
                    width: null,
                    height: null,
                },
            ],
        });
        expect(profile.imageUrl).toBe('https://i.scdn.co/image/any');
    });

    it('gives no image when the person has none', () => {
        const profile = toProfile({ id: 'nicla', images: [] });
        expect(profile.imageUrl).toBeNull();
    });
});
