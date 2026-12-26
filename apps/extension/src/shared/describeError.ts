import type { AppError, ErrorCode, ErrorSource } from './AppError';

/** An error in words: what happened, and the words of the service or browser, if it gave some. */
export type ErrorText = {
    title: string;
    detail?: string | undefined;
};

const SOURCE_NAMES: Record<ErrorSource, string> = {
    extension: 'Encore',
    browser: 'The browser',
};

const TITLES: Record<ErrorCode, (source: string) => string> = {
    forbidden: (source) => `${source} doesn't allow this.`,
    not_found: (source) => `${source} can't find this.`,
    rate_limited: (source) => `${source} is busy. Encore tries again soon.`,
    offline: (source) => `Can't connect to ${source}. Check your connection.`,
    unavailable: (source) => `${source} isn't responding. Try again later.`,
    invalid_response: (source) => `${source} sent data that Encore can't read.`,
    unsupported_page: () => "Encore can't capture on this page.",
    capture_lost: () => 'The capture stopped when the page changed.',
    page_lost: () => 'The captured page closed or shows another site.',
    unexpected: () => 'Something went wrong.',
};

/** The one place that turns an error into words for the UI. */
export function describeError(error: AppError): ErrorText {
    return {
        title: TITLES[error.code](SOURCE_NAMES[error.source]),
        detail: error.detail,
    };
}
