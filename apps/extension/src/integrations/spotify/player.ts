import type { Playback, PlaybackItem } from '@/shared/playback';

import {
    getInformationAboutTheUsersCurrentPlayback,
    pauseAUsersPlayback,
    seekToPositionInCurrentlyPlayingTrack,
    skipUsersPlaybackToNextTrack,
    skipUsersPlaybackToPreviousTrack,
    startAUsersPlayback,
} from './generated/sdk.gen';
import type { CurrentlyPlayingContextObject } from './generated/types.gen';
import { findSmallest } from './images';
import { spotifyClient } from './spotifyClient';

type Item = NonNullable<CurrentlyPlayingContextObject['item']>;

function toItem(item: Item): PlaybackItem {
    if (item.type === 'episode') {
        return {
            uri: item.uri,
            name: item.name,
            artists: [item.show.name],
            imageUrl: findSmallest(item.images)?.url ?? null,
            durationMs: item.duration_ms,
        };
    }
    return {
        uri: item.uri ?? '',
        name: item.name ?? '',
        artists: (item.artists ?? []).flatMap((artist) => artist.name ?? []),
        imageUrl: findSmallest(item.album?.images ?? [])?.url ?? null,
        durationMs: item.duration_ms ?? 0,
    };
}

/** Trims Spotify's playback state to the app's. `readAt` is when the background read it. */
export function toPlayback(
    state: CurrentlyPlayingContextObject,
    readAt: number
): Playback {
    const deviceName = state.device?.name;
    return {
        isPlaying: state.is_playing ?? false,
        progressMs: state.progress_ms ?? 0,
        readAt,
        item: state.item ? toItem(state.item) : null,
        device: deviceName === undefined ? null : { name: deviceName },
    };
}

/** The playback state, or null when no device plays or paused anything. */
export async function getPlayback(): Promise<Playback | null> {
    const { data, response } = await getInformationAboutTheUsersCurrentPlayback(
        {
            client: spotifyClient,
            throwOnError: true,
            // Spotify sends only tracks unless the call asks for episodes too.
            query: { additional_types: 'episode' },
        }
    );
    // Spotify answers 204 with no body when no device is active, and the client then skips the check.
    if (response.status === 204 || !data) return null;
    return toPlayback(data, Date.now());
}

const OPTIONS = { client: spotifyClient, throwOnError: true } as const;

export async function play(): Promise<void> {
    await startAUsersPlayback(OPTIONS);
}

export async function pause(): Promise<void> {
    await pauseAUsersPlayback(OPTIONS);
}

export async function next(): Promise<void> {
    await skipUsersPlaybackToNextTrack(OPTIONS);
}

export async function previous(): Promise<void> {
    await skipUsersPlaybackToPreviousTrack(OPTIONS);
}

export async function seek(positionMs: number): Promise<void> {
    await seekToPositionInCurrentlyPlayingTrack({
        ...OPTIONS,
        query: { position_ms: Math.round(positionMs) },
    });
}
