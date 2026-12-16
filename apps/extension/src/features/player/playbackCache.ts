import type { Playback } from '@/shared/playback';

import { predictProgress } from './progress';

/** The query key of the playback state, which the poll and the controls share. */
export const PLAYBACK_KEY = ['playback'] as const;

// A playing track changes often, so it polls faster than a paused one.
const PLAYING_INTERVAL_MS = 2000;
const IDLE_INTERVAL_MS = 5000;

/** A change that the playback bar asks Spotify for. */
export type Control =
    | { type: 'play' }
    | { type: 'pause' }
    | { type: 'next' }
    | { type: 'previous' }
    | { type: 'seek'; positionMs: number };

/** How long to wait for the next poll. */
export function pollInterval(playback: Playback | null | undefined): number {
    return playback?.isPlaying ? PLAYING_INTERVAL_MS : IDLE_INTERVAL_MS;
}

/** The state that a control gives before Spotify answers. Next and previous wait for the poll, because the next item is unknown. */
export function applyControl(
    playback: Playback | null,
    control: Control,
    now: number
): Playback | null {
    if (playback === null) return null;
    switch (control.type) {
        case 'play':
            return { ...playback, isPlaying: true, readAt: now };
        case 'pause':
            return {
                ...playback,
                isPlaying: false,
                progressMs: predictProgress(playback, now),
                readAt: now,
            };
        case 'seek':
            return { ...playback, progressMs: control.positionMs, readAt: now };
        case 'next':
        case 'previous':
            return playback;
    }
}
