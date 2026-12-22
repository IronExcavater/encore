import { describe, expect, it } from 'vitest';

import { AppError } from '@/shared/AppError';

import { retryDelay, shouldRetry } from './queryClient';

describe('shouldRetry', () => {
    it('retries offline, unavailable and rate_limited', () => {
        for (const code of [
            'offline',
            'unavailable',
            'rate_limited',
        ] as const) {
            expect(shouldRetry(0, new AppError(code, 'extension'))).toBe(true);
        }
    });

    it('stops after three retries', () => {
        expect(shouldRetry(3, new AppError('offline', 'extension'))).toBe(
            false
        );
    });

    it('never retries forbidden', () => {
        expect(shouldRetry(0, new AppError('forbidden', 'extension'))).toBe(
            false
        );
    });

    it('never retries invalid_response', () => {
        expect(
            shouldRetry(0, new AppError('invalid_response', 'extension'))
        ).toBe(false);
    });

    it('never retries a plain error, because that is a bug', () => {
        expect(shouldRetry(0, new Error('bug'))).toBe(false);
    });
});

describe('retryDelay', () => {
    it('waits at least retryAfter and adds at most one second of jitter', () => {
        const delay = retryDelay(
            0,
            new AppError('rate_limited', 'extension', { retryAfter: 3000 })
        );
        expect(delay).toBeGreaterThanOrEqual(3000);
        expect(delay).toBeLessThanOrEqual(4000);
    });

    it('backs off exponentially without retryAfter', () => {
        expect(retryDelay(1, new AppError('offline', 'extension'))).toBe(2000);
    });

    it('caps the back-off at 30 seconds', () => {
        expect(retryDelay(10, new AppError('offline', 'extension'))).toBe(
            30_000
        );
    });
});
