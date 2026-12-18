import {
    type Playback,
    type PlaybackDevice,
    type PlaybackItem,
    type Repeat,
    REPEAT_MODES,
} from '@/shared/playback';

import {
    getInformationAboutTheUsersCurrentPlayback,
    pauseAUsersPlayback,
    seekToPositionInCurrentlyPlayingTrack,
    setRepeatModeOnUsersPlayback,
    setVolumeForUsersPlayback,
    skipUsersPlaybackToNextTrack,
    skipUsersPlaybackToPreviousTrack,
    startAUsersPlayback,
    toggleShuffleForUsersPlayback,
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

function toRepeat(state: string | undefined): Repeat {
    return REPEAT_MODES.find((mode) => mode === state) ?? 'off';
}

function toDevice(
    device: CurrentlyPlayingContextObject['device']
): PlaybackDevice | null {
    if (device?.name === undefined) return null;
    return {
        name: device.name,
        volumePercent: device.volume_percent ?? null,
        supportsVolume: device.supports_volume ?? false,
    };
}

/** Trims Spotify's playback state to the app's. `readAt` is when the background read it. */
export function toPlayback(
    state: CurrentlyPlayingContextObject,
    readAt: number
): Playback {
    return {
        isPlaying: state.is_playing ?? false,
        progressMs: state.progress_ms ?? 0,
        readAt,
        item: state.item ? toItem(state.item) : null,
        shuffle: state.shuffle_state ?? false,
        repeat: toRepeat(state.repeat_state),
        device: toDevice(state.device),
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

export async function setShuffle(state: boolean): Promise<void> {
    await toggleShuffleForUsersPlayback({ ...OPTIONS, query: { state } });
}

export async function setRepeat(state: Repeat): Promise<void> {
    await setRepeatModeOnUsersPlayback({ ...OPTIONS, query: { state } });
}

export async function setVolume(percent: number): Promise<void> {
    await setVolumeForUsersPlayback({
        ...OPTIONS,
        query: { volume_percent: Math.round(percent) },
    });
}
