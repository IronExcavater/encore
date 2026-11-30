import { QueryClient } from '@tanstack/react-query';

import { AppError, type ErrorCode } from '@/shared/AppError';

/** The most times a query tries again after its first failure. */
export const MAX_RETRIES = 3;

const MAX_DELAY = 30_000;
const MAX_JITTER = 1000;

// Only failures that can pass on their own are worth another try.
const RETRY_CODES: readonly ErrorCode[] = [
    'rate_limited',
    'offline',
    'unavailable',
];

/** Whether a failed query tries again. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
    if (failureCount >= MAX_RETRIES) return false;
    // A plain Error is a bug, and another try only hides it.
    if (!(error instanceof Error) || !('code' in error)) return false;
    return RETRY_CODES.includes(AppError.from(error).code);
}

/** How long to wait before the next try, in milliseconds. */
export function retryDelay(attempt: number, error: unknown): number {
    const { retryAfter } = AppError.from(error);
    if (retryAfter !== undefined) {
        // Jitter keeps the popup and the side panel from trying at the same moment.
        return retryAfter + Math.random() * MAX_JITTER;
    }
    return Math.min(1000 * 2 ** attempt, MAX_DELAY);
}

/** The app's query client, with the retry rule for queries. */
export function createQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: { retry: shouldRetry, retryDelay },
            mutations: { retry: false },
        },
    });
}
