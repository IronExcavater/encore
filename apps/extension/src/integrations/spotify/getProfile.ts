import type { Profile } from '@/shared/profile';

import { getCurrentUsersProfile } from './generated/sdk.gen';
import type { PrivateUserObject } from './generated/types.gen';
import { findSmallest } from './images';
import { spotifyClient } from './spotifyClient';

/** Trims Spotify's user to the app's profile. A user with no display name shows their user ID, as Spotify does. */
export function toProfile(user: PrivateUserObject): Profile {
    return {
        accountId: user.account_id ?? null,
        name: user.display_name ?? user.id ?? 'Spotify user',
        imageUrl: findSmallest(user.images ?? [])?.url ?? null,
    };
}

/** The signed-in person's profile. */
export async function getProfile(): Promise<Profile> {
    const { data } = await getCurrentUsersProfile({
        client: spotifyClient,
        throwOnError: true,
    });
    return toProfile(data);
}
