/** What went wrong. The UI decides what to show from this, not from an HTTP status. */
export const ERROR_CODES = [
    'signed_out',
    'forbidden',
    'premium_required',
    'no_active_device',
    'not_found',
    'rate_limited',
    'offline',
    'unavailable',
    'invalid_response',
    'unexpected',
] as const;

/** Who it went wrong in. */
export const ERROR_SOURCES = [
    'extension',
    'spotify',
    'lrclib',
    'genius',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];
export type ErrorSource = (typeof ERROR_SOURCES)[number];

export type AppErrorOptions = {
    /** How long to wait before a retry, in milliseconds. */
    retryAfter?: number | undefined;
    cause?: unknown;
};

function isErrorCode(value: unknown): value is ErrorCode {
    return ERROR_CODES.some((code) => code === value);
}

function isErrorSource(value: unknown): value is ErrorSource {
    return ERROR_SOURCES.some((source) => source === value);
}

/** The one error type that crosses from the background to the UI. */
export class AppError extends Error {
    readonly code: ErrorCode;
    readonly source: ErrorSource;
    readonly retryAfter?: number | undefined;

    constructor(
        code: ErrorCode,
        source: ErrorSource,
        options: AppErrorOptions = {}
    ) {
        super(`${source} ${code}`, { cause: options.cause });
        this.name = 'AppError';
        // Messaging copies only own enumerable fields, so each one is set here.
        this.code = code;
        this.source = source;
        if (options.retryAfter !== undefined) {
            this.retryAfter = options.retryAfter;
        }
    }

    /** Rebuilds an AppError from anything that was thrown, like the plain Error that messaging delivers. */
    static from(error: unknown): AppError {
        if (error instanceof AppError) return error;
        if (typeof error !== 'object' || error === null) {
            return new AppError('unexpected', 'extension', { cause: error });
        }

        const code = 'code' in error ? error.code : undefined;
        const source = 'source' in error ? error.source : undefined;
        const retryAfter = 'retryAfter' in error ? error.retryAfter : undefined;

        return new AppError(
            isErrorCode(code) ? code : 'unexpected',
            isErrorSource(source) ? source : 'extension',
            {
                retryAfter:
                    typeof retryAfter === 'number' ? retryAfter : undefined,
                cause: error,
            }
        );
    }
}
