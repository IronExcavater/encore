import { describe, expect, it } from 'vitest';

import type {
    EpisodeObject,
    ImageObject,
    TrackObject,
} from './generated/types.gen';
import { zCurrentlyPlayingContextObject } from './generated/zod.gen';
import { toPlayback } from './player';

function album(images: ImageObject[]): NonNullable<TrackObject['album']> {
    return {
        album_type: 'album',
        total_tracks: 12,
        external_urls: {},
        href: 'https://api.spotify.com/v1/albums/4aawyAB9vmqN3uQ7FjRGTy',
        id: '4aawyAB9vmqN3uQ7FjRGTy',
        images,
        name: 'Global Warming',
        release_date: '2012-11-16',
        release_date_precision: 'day',
        type: 'album',
        uri: 'spotify:album:4aawyAB9vmqN3uQ7FjRGTy',
        artists: [{ name: 'Pitbull' }],
    };
}

function episode(): EpisodeObject {
    const images = [
        { url: 'https://i.scdn.co/image/ep640', width: 640, height: 640 },
        { url: 'https://i.scdn.co/image/ep64', width: 64, height: 64 },
    ];
    return {
        description: 'A look at the week in music.',
        html_description: '<p>A look at the week in music.</p>',
        duration_ms: 1_686_230,
        explicit: false,
        external_urls: {},
        href: 'https://api.spotify.com/v1/episodes/512ojhOuo1ktJprKbVcKyQ',
        id: '512ojhOuo1ktJprKbVcKyQ',
        images,
        is_externally_hosted: false,
        is_playable: true,
        languages: ['en'],
        name: 'Starting Your Own Podcast',
        release_date: '1981-12-15',
        release_date_precision: 'day',
        uri: 'spotify:episode:512ojhOuo1ktJprKbVcKyQ',
        type: 'episode',
        show: {
            copyrights: [],
            description: 'Music news.',
            html_description: '<p>Music news.</p>',
            explicit: false,
            external_urls: {},
            href: 'https://api.spotify.com/v1/shows/38bS44xjbVVZ3No3ByF1dJ',
            id: '38bS44xjbVVZ3No3ByF1dJ',
            images,
            is_externally_hosted: false,
            languages: ['en'],
            media_type: 'audio',
            name: 'The Music Week',
            publisher: 'Encore Radio',
            type: 'show',
            uri: 'spotify:show:38bS44xjbVVZ3No3ByF1dJ',
            total_episodes: 120,
        },
    };
}

const READ_AT = 1_765_900_000_000;

describe('toPlayback', () => {
    it('trims a playing track to its name, artists, smallest image and duration', () => {
        const playback = toPlayback(
            {
                is_playing: true,
                progress_ms: 44_272,
                currently_playing_type: 'track',
                device: { id: 'd1', name: 'Kitchen speaker', type: 'Speaker' },
                item: {
                    type: 'track',
                    uri: 'spotify:track:11dFghVXANMlKmJXsNCbNl',
                    name: 'Feel This Moment',
                    duration_ms: 229_506,
                    artists: [
                        { name: 'Pitbull' },
                        { name: 'Christina Aguilera' },
                    ],
                    album: album([
                        {
                            url: 'https://i.scdn.co/image/640',
                            width: 640,
                            height: 640,
                        },
                        {
                            url: 'https://i.scdn.co/image/64',
                            width: 64,
                            height: 64,
                        },
                        {
                            url: 'https://i.scdn.co/image/300',
                            width: 300,
                            height: 300,
                        },
                    ]),
                },
            },
            READ_AT
        );
        expect(playback).toEqual({
            isPlaying: true,
            progressMs: 44_272,
            readAt: READ_AT,
            shuffle: false,
            repeat: 'off',
            device: {
                name: 'Kitchen speaker',
                volumePercent: null,
                supportsVolume: false,
            },
            item: {
                uri: 'spotify:track:11dFghVXANMlKmJXsNCbNl',
                name: 'Feel This Moment',
                artists: ['Pitbull', 'Christina Aguilera'],
                imageUrl: 'https://i.scdn.co/image/64',
                durationMs: 229_506,
            },
        });
    });

    it('names the show as the one artist of an episode', () => {
        const playback = toPlayback(
            {
                is_playing: true,
                progress_ms: 1_000,
                currently_playing_type: 'episode',
                item: episode(),
            },
            READ_AT
        );
        expect(playback.item).toEqual({
            uri: 'spotify:episode:512ojhOuo1ktJprKbVcKyQ',
            name: 'Starting Your Own Podcast',
            artists: ['The Music Week'],
            imageUrl: 'https://i.scdn.co/image/ep64',
            durationMs: 1_686_230,
        });
    });

    it('gives no item for an ad', () => {
        const playback = toPlayback(
            {
                is_playing: true,
                progress_ms: 5_000,
                currently_playing_type: 'ad',
                item: null,
            },
            READ_AT
        );
        expect(playback.item).toBeNull();
    });

    it('keeps the time that the background read the state', () => {
        const playback = toPlayback(
            { is_playing: false, progress_ms: 0, item: null },
            READ_AT
        );
        expect(playback.readAt).toBe(READ_AT);
    });

    it('reads shuffle and repeat', () => {
        const playback = toPlayback(
            {
                is_playing: true,
                shuffle_state: true,
                repeat_state: 'context',
                item: null,
            },
            READ_AT
        );
        expect([playback.shuffle, playback.repeat]).toEqual([true, 'context']);
    });

    it('takes a repeat state that it does not know as off', () => {
        const playback = toPlayback(
            { repeat_state: 'everything', item: null },
            READ_AT
        );
        expect(playback.repeat).toBe('off');
    });

    it('reads the device volume and whether the device can change it', () => {
        const playback = toPlayback(
            {
                item: null,
                device: {
                    name: 'Kitchen speaker',
                    volume_percent: 48,
                    supports_volume: true,
                },
            },
            READ_AT
        );
        expect(playback.device).toEqual({
            name: 'Kitchen speaker',
            volumePercent: 48,
            supportsVolume: true,
        });
    });

    it('gives no device when Spotify sends none', () => {
        const playback = toPlayback(
            { is_playing: false, progress_ms: 0, item: null },
            READ_AT
        );
        expect(playback.device).toBeNull();
    });
});

describe('the playback state check', () => {
    it('refuses an item that is neither a track nor an episode', () => {
        const state = { item: { type: 'track', name: {} } };
        expect(zCurrentlyPlayingContextObject.safeParse(state).success).toBe(
            false
        );
    });

    it('takes a state with no item and no context', () => {
        const state = { is_playing: false, item: null, context: null };
        expect(zCurrentlyPlayingContextObject.safeParse(state).success).toBe(
            true
        );
    });

    it('takes a state with an episode', () => {
        const state = { is_playing: true, item: episode() };
        expect(zCurrentlyPlayingContextObject.safeParse(state).success).toBe(
            true
        );
    });
});
