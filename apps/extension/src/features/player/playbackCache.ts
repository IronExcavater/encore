import type { Playback, Repeat } from '@/shared/playback';

import { MAX_LAG_MS, predictProgress } from './progress';

/** The query key of the playback state, which the poll and the controls share. */
export const PLAYBACK_KEY = ['playback'] as const;

/** The mutation key of the controls, so the poll can see that one is still pending. */
export const CONTROL_KEY = ['playbackControl'] as const;

/** The query key of the control that waits for Spotify's state to show it. Its own root keeps it out of the poll's refetch. */
export const HOLD_KEY = ['playbackHold'] as const;

// Spotify's state lags its commands by a second or two, so a poll in that time can still show the old state.
const HOLD_MS = 2500;

// A playing track changes often, so it polls faster than a paused one.
const PLAYING_INTERVAL_MS = 2000;
const IDLE_INTERVAL_MS = 5000;

/** A change that the playback bar asks Spotify for. */
export type Control =
    | { type: 'play' }
    | { type: 'pause' }
    | { type: 'next' }
    | { type: 'previous' }
    | { type: 'seek'; positionMs: number }
    | { type: 'shuffle'; state: boolean }
    | { type: 'repeat'; state: Repeat }
    | { type: 'volume'; percent: number };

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
        case 'shuffle':
            return { ...playback, shuffle: control.state };
        case 'repeat':
            return { ...playback, repeat: control.state };
        case 'volume':
            return playback.device
                ? {
                      ...playback,
                      device: {
                          ...playback.device,
                          volumePercent: control.percent,
                      },
                  }
                : playback;
        case 'next':
        case 'previous':
            return playback;
    }
}

/** Takes back only what a failed control changed, so the controls after it keep their state. */
export function revertControl(
    shown: Playback | null,
    previous: Playback,
    control: Control
): Playback | null {
    if (shown === null) return null;
    switch (control.type) {
        case 'play':
        case 'pause':
        case 'seek':
            return {
                ...shown,
                isPlaying: previous.isPlaying,
                progressMs: previous.progressMs,
                readAt: previous.readAt,
            };
        case 'shuffle':
            return { ...shown, shuffle: previous.shuffle };
        case 'repeat':
            return { ...shown, repeat: previous.repeat };
        case 'volume':
            return { ...shown, device: previous.device };
        case 'next':
        case 'previous':
            return shown;
    }
}

/** The state that a control gave, and how long polls that disagree with it are too old to show. */
export type Hold = { playback: Playback; until: number };

/** Holds the state that a control gave, from now. */
export function holdControl(playback: Playback, now: number): Hold {
    return { playback, until: now + HOLD_MS };
}

/** Whether a poll comes from before Spotify applied the held control, so the app keeps the state that it shows. */
export function isStale(
    hold: Hold | undefined,
    poll: Playback | null,
    now: number
): boolean {
    if (hold === undefined || now >= hold.until) return false;
    if (poll === null) return true;
    const held = hold.playback;
    const differs =
        poll.isPlaying !== held.isPlaying ||
        poll.shuffle !== held.shuffle ||
        poll.repeat !== held.repeat ||
        poll.device?.volumePercent !== held.device?.volumePercent;
    if (differs) return true;
    const gap = predictProgress(poll, now) - predictProgress(held, now);
    return Math.abs(gap) > MAX_LAG_MS;
}
