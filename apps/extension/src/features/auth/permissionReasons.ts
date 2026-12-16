import type { SpotifyScope } from '@/shared/spotifyScopes';

/** What each Spotify permission lets Encore do, in the words that the permissions dialog shows. */
export const PERMISSION_REASONS: Record<
    SpotifyScope,
    { name: string; reason: string }
> = {
    'user-read-private': {
        name: 'Your profile',
        reason: 'Shows your name and picture.',
    },
    'user-read-playback-state': {
        name: 'What you play',
        reason: 'Shows the track, its progress and your device in the playback bar.',
    },
    'user-modify-playback-state': {
        name: 'Playback control',
        reason: 'Lets the playback bar play, pause, skip and seek.',
    },
};
