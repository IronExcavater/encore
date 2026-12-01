/** Reads a `Retry-After` header, in seconds or as an HTTP date, as milliseconds from now. */
export function parseRetryAfter(
    value: string | null,
    now: number
): number | undefined {
    if (value === null) return undefined;

    const trimmed = value.trim();
    if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;

    const date = Date.parse(trimmed);
    if (Number.isNaN(date)) return undefined;
    return Math.max(0, date - now);
}
