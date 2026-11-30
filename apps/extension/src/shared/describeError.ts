import type { AppError, ErrorCode, ErrorSource } from './AppError';

const SOURCE_NAMES: Record<ErrorSource, string> = {
    extension: 'Encore',
    spotify: 'Spotify',
    lrclib: 'LRCLIB',
    genius: 'Genius',
};

const MESSAGES: Record<ErrorCode, (source: string) => string> = {
    signed_out: () => 'Sign in with Spotify to continue.',
    forbidden: (source) => `${source} doesn't allow this.`,
    premium_required: () => 'This needs Spotify Premium.',
    no_active_device: () => 'Start Spotify on a device first.',
    not_found: (source) => `${source} can't find this.`,
    rate_limited: (source) => `${source} is busy. Encore tries again soon.`,
    offline: (source) => `Can't connect to ${source}. Check your connection.`,
    unavailable: (source) => `${source} isn't responding. Try again later.`,
    invalid_response: (source) => `${source} sent data that Encore can't read.`,
    unexpected: () => 'Something went wrong.',
};

/** The one place that turns an error's code and source into words for the UI. */
export function describeError(error: AppError): string {
    return MESSAGES[error.code](SOURCE_NAMES[error.source]);
}
