import type { AppError, ErrorCode, ErrorSource } from './AppError';

/** An error in words: what happened, and the words of the service or browser, if it gave some. */
export type ErrorText = {
    title: string;
    detail?: string | undefined;
};

const SOURCE_NAMES: Record<ErrorSource, string> = {
    extension: 'Encore',
    spotify: 'Spotify',
    lrclib: 'LRCLIB',
    genius: 'Genius',
};

const TITLES: Record<ErrorCode, (source: string) => string> = {
    signed_out: () => 'Sign in with Spotify to continue.',
    sign_in_failed: (source) => `${source} couldn't finish the sign-in.`,
    forbidden: (source) => `${source} doesn't allow this.`,
    premium_required: () =>
        'Spotify Premium is needed to control playback from Encore.',
    no_active_device: () => 'Start Spotify on a device, then try again.',
    not_found: (source) => `${source} can't find this.`,
    rate_limited: (source) => `${source} is busy. Encore tries again soon.`,
    offline: (source) => `Can't connect to ${source}. Check your connection.`,
    unavailable: (source) => `${source} isn't responding. Try again later.`,
    invalid_response: (source) => `${source} sent data that Encore can't read.`,
    unexpected: () => 'Something went wrong.',
};

/** The one place that turns an error into words for the UI. */
export function describeError(error: AppError): ErrorText {
    return {
        title: TITLES[error.code](SOURCE_NAMES[error.source]),
        detail: error.detail,
    };
}
