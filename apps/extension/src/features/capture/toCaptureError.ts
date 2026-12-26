import { AppError } from '@/shared/AppError';

// The browser refuses to script these pages: its own pages, the store, sites with no host permission, and failed loads.
const UNSUPPORTED = [
    /cannot access/i,
    /cannot be scripted/i,
    /missing host permission/i,
    /showing error page/i,
];

// The page navigated or closed, so the recorder that answered is gone.
const LOST = [/receiving end does not exist/i, /message port closed/i];

// The tab of the capture closed, so the browser finds no tab with its ID.
const GONE = /no tab with id/i;

/** Maps a failure of `scripting` or `tabs` messaging to an AppError, once, with the browser's words as its detail. */
export function toCaptureError(error: unknown): AppError {
    if (error instanceof AppError) return error;
    const detail = error instanceof Error ? error.message : String(error);
    if (UNSUPPORTED.some((pattern) => pattern.test(detail)))
        return new AppError('unsupported_page', 'browser', {
            detail,
            cause: error,
        });
    if (LOST.some((pattern) => pattern.test(detail)))
        return new AppError('capture_lost', 'browser', {
            detail,
            cause: error,
        });
    if (GONE.test(detail))
        return new AppError('page_lost', 'browser', { detail, cause: error });
    return new AppError('unexpected', 'extension', { detail, cause: error });
}
