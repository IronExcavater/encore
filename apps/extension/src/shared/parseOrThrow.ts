import type { z } from 'zod';

import { AppError, type ErrorSource } from './AppError';

/** Parses outside data with its schema, or throws `invalid_response` from the source that sent it. */
export function parseOrThrow<T extends z.ZodType>(
    schema: T,
    data: unknown,
    source: ErrorSource
): z.output<T> {
    const result = schema.safeParse(data);
    if (result.success) return result.data;

    if (import.meta.env.DEV) {
        console.error(
            `${source} sent data that failed its check`,
            result.error.issues.map((issue) => issue.path.join('.'))
        );
    }
    throw new AppError('invalid_response', source, { cause: result.error });
}
