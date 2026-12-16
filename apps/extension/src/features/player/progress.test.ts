import { describe, expect, it } from 'vitest';

import type { Playback } from '@/shared/playback';

import { formatTime, keepForward, predictProgress } from './progress';

const NOW = 1_765_900_000_000;

function playback(changes: Partial<Playback> = {}): Playback {
    return {
        isPlaying: true,
        progressMs: 60_000,
        readAt: NOW,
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

describe('predictProgress', () => {
    it('adds the time since the read while it plays', () => {
        expect(predictProgress(playback(), NOW + 1500)).toBe(61_500);
    });

    it('stays at the read progress while paused', () => {
        expect(
            predictProgress(playback({ isPlaying: false }), NOW + 1500)
        ).toBe(60_000);
    });

    it('stops at the duration when the track ends between polls', () => {
        expect(
            predictProgress(playback({ progressMs: 224_000 }), NOW + 5000)
        ).toBe(225_000);
    });
});

describe('keepForward', () => {
    const previous = playback({ readAt: NOW - 2000 });

    it('keeps the prediction when a poll of the same item is 1.5 s behind or less', () => {
        const next = playback({ progressMs: 60_500 });
        expect(keepForward(previous, next, NOW)).toEqual({
            ...next,
            progressMs: 62_000,
            readAt: NOW,
        });
    });

    it('takes a poll that is more than 1.5 s behind, as after a seek', () => {
        const next = playback({ progressMs: 60_400 });
        expect(keepForward(previous, next, NOW)).toEqual(next);
    });

    it('takes the poll of a new item even when its progress is small', () => {
        const item = {
            uri: 'spotify:track:7ouMYWpwJ422jRcDASZB7P',
            name: 'Hold On',
            artists: ['Wilson Phillips'],
            imageUrl: null,
            durationMs: 266_000,
        };
        const next = playback({ progressMs: 61_000, item });
        expect(keepForward(previous, next, NOW)).toEqual(next);
    });

    it('takes the first poll as it is', () => {
        const next = playback();
        expect(keepForward(undefined, next, NOW)).toEqual(next);
    });
});

describe('formatTime', () => {
    it('shows zero as 0:00', () => {
        expect(formatTime(0)).toBe('0:00');
    });

    it('drops the part of a second', () => {
        expect(formatTime(61_500)).toBe('1:01');
    });

    it('shows a 3:45 track as 3:45', () => {
        expect(formatTime(225_000)).toBe('3:45');
    });

    it('adds the hours to an hour or more', () => {
        expect(formatTime(3_661_000)).toBe('1:01:01');
    });
});
