import type { Profile } from '@/shared/profile';

import { getCurrentUsersProfile } from './generated/sdk.gen';
import type { PrivateUserObject } from './generated/types.gen';
import { spotifyClient } from './spotifyClient';

type Image = NonNullable<PrivateUserObject['images']>[number];

// Spotify gives no order for the images, so the smallest one is found by its width.
function findSmallest(images: Image[]): Image | undefined {
    return images.reduce<Image | undefined>((smallest, image) => {
        if (smallest === undefined) return image;
        return (image.width ?? Infinity) < (smallest.width ?? Infinity)
            ? image
            : smallest;
    }, undefined);
}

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
