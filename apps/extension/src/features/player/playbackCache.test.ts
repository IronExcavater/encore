import { describe, expect, it } from 'vitest';

import type { Playback } from '@/shared/playback';

import { applyControl, pollInterval } from './playbackCache';
import { predictProgress } from './progress';

const NOW = 1_765_900_000_000;

function playback(changes: Partial<Playback> = {}): Playback {
    return {
        isPlaying: true,
        progressMs: 60_000,
        readAt: NOW - 2000,
        device: { name: 'Kitchen speaker' },
        item: {
            uri: 'spotify:track:11dFghVXANMlKmJXsNCbNl',
            name: 'Feel This Moment',
            artists: ['Pitbull'],
            imageUrl: null,
            durationMs: 225_000,
        },
        ...changes,
    };
}

describe('pollInterval', () => {
    it('polls every 2 s while it plays', () => {
        expect(pollInterval(playback())).toBe(2000);
    });

    it('polls every 5 s while paused', () => {
        expect(pollInterval(playback({ isPlaying: false }))).toBe(5000);
    });

    it('polls every 5 s when nothing plays', () => {
        expect(pollInterval(null)).toBe(5000);
    });

    it('polls every 5 s before the first answer', () => {
        expect(pollInterval(undefined)).toBe(5000);
    });
});

describe('applyControl', () => {
    it('marks the state playing and restarts the clock at now', () => {
        const paused = playback({ isPlaying: false });
        expect(applyControl(paused, { type: 'play' }, NOW)).toEqual({
            ...paused,
            isPlaying: true,
            readAt: NOW,
        });
    });

    it('freezes the predicted progress on pause', () => {
        const state = playback();
        expect(applyControl(state, { type: 'pause' }, NOW)).toEqual({
            ...state,
            isPlaying: false,
            progressMs: predictProgress(state, NOW),
            readAt: NOW,
        });
    });

    it('moves the progress to the seek position', () => {
        const state = playback();
        expect(
            applyControl(state, { type: 'seek', positionMs: 30_000 }, NOW)
        ).toEqual({
            ...state,
            progressMs: 30_000,
            readAt: NOW,
        });
    });

    it('leaves the state alone for next and previous', () => {
        const state = playback();
        expect(applyControl(state, { type: 'next' }, NOW)).toBe(state);
        expect(applyControl(state, { type: 'previous' }, NOW)).toBe(state);
    });

    it('gives null back for any control when nothing plays', () => {
        expect(applyControl(null, { type: 'play' }, NOW)).toBeNull();
    });
});
