import { describe, expect, it } from 'vitest';

import type { Playback } from '@/shared/playback';

import {
    applyControl,
    holdControl,
    isStale,
    pollInterval,
} from './playbackCache';
import { predictProgress } from './progress';

const NOW = 1_765_900_000_000;

function playback(changes: Partial<Playback> = {}): Playback {
    return {
        isPlaying: true,
        progressMs: 60_000,
        readAt: NOW - 2000,
        shuffle: false,
        repeat: 'off',
        device: {
            name: 'Kitchen speaker',
            volumePercent: 50,
            supportsVolume: true,
        },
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

    it('turns shuffle on', () => {
        expect(
            applyControl(playback(), { type: 'shuffle', state: true }, NOW)
                ?.shuffle
        ).toBe(true);
    });

    it('sets the repeat mode', () => {
        expect(
            applyControl(playback(), { type: 'repeat', state: 'track' }, NOW)
                ?.repeat
        ).toBe('track');
    });

    it('sets the device volume', () => {
        expect(
            applyControl(playback(), { type: 'volume', percent: 0 }, NOW)
                ?.device?.volumePercent
        ).toBe(0);
    });

    it('gives null back for any control when nothing plays', () => {
        expect(applyControl(null, { type: 'play' }, NOW)).toBeNull();
    });
});

describe('isStale', () => {
    const paused = playback({ isPlaying: false, readAt: NOW });
    const hold = holdControl(paused, NOW);

    it('keeps the shown pause while a poll still says playing', () => {
        expect(isStale(hold, playback({ readAt: NOW + 500 }), NOW + 500)).toBe(
            true
        );
    });

    it('takes a poll that agrees with the control', () => {
        expect(
            isStale(
                hold,
                playback({ isPlaying: false, readAt: NOW + 500 }),
                NOW + 500
            )
        ).toBe(false);
    });

    it('keeps the shown seek while a poll is far from its position', () => {
        const seeked = holdControl(
            playback({ progressMs: 150_000, readAt: NOW }),
            NOW
        );
        expect(
            isStale(seeked, playback({ readAt: NOW + 500 }), NOW + 500)
        ).toBe(true);
    });

    it('keeps the shown state while Spotify reports nothing just after a control', () => {
        expect(isStale(hold, null, NOW + 500)).toBe(true);
    });

    it('keeps the shown shuffle while a poll still has the old one', () => {
        const shuffled = holdControl(
            playback({ shuffle: true, readAt: NOW }),
            NOW
        );
        expect(
            isStale(shuffled, playback({ readAt: NOW + 500 }), NOW + 500)
        ).toBe(true);
    });

    it('keeps the shown repeat while a poll still has the old one', () => {
        const repeated = holdControl(
            playback({ repeat: 'track', readAt: NOW }),
            NOW
        );
        expect(
            isStale(repeated, playback({ readAt: NOW + 500 }), NOW + 500)
        ).toBe(true);
    });

    it('keeps the shown volume while a poll still has the old one', () => {
        const device = {
            name: 'Kitchen speaker',
            volumePercent: 0,
            supportsVolume: true,
        };
        const muted = holdControl(playback({ device, readAt: NOW }), NOW);
        expect(isStale(muted, playback({ readAt: NOW + 500 }), NOW + 500)).toBe(
            true
        );
    });

    it('takes any poll once the hold ends', () => {
        expect(
            isStale(hold, playback({ readAt: NOW + 2500 }), NOW + 2500)
        ).toBe(false);
    });

    it('takes any poll when no control is held', () => {
        expect(isStale(undefined, playback(), NOW)).toBe(false);
    });
});
