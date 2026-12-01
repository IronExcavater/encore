/** What went wrong. The UI decides what to show from this, not from an HTTP status. */
export const ERROR_CODES = [
    'signed_out',
    'sign_in_failed',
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

/** An error as plain data, which storage and messaging can carry. */
export type ErrorInfo = {
    code: ErrorCode;
    source: ErrorSource;
    /** The words of the service or the browser, like `Authorization page could not be loaded.` */
    detail?: string | undefined;
};

export type AppErrorOptions = {
    /** How long to wait before a retry, in milliseconds. */
    retryAfter?: number | undefined;
    /** The words of the service or the browser, for a person who wants to know more. */
    detail?: string | undefined;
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
    readonly detail?: string | undefined;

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
        if (options.detail !== undefined) {
            this.detail = options.detail;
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
        const detail = 'detail' in error ? error.detail : undefined;
        // A plain error, like a bug, still tells a person what happened through its own message.
        const message =
            !isErrorCode(code) && error instanceof Error
                ? error.message
                : undefined;

        return new AppError(
            isErrorCode(code) ? code : 'unexpected',
            isErrorSource(source) ? source : 'extension',
            {
                retryAfter:
                    typeof retryAfter === 'number' ? retryAfter : undefined,
                detail: typeof detail === 'string' ? detail : message,
                cause: error,
            }
        );
    }

    /** The error as plain data, for storage. */
    toInfo(): ErrorInfo {
        return { code: this.code, source: this.source, detail: this.detail };
    }
}
