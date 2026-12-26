/** A site that a person allowed. */
export type Site = {
    /** What the list shows, like `https://example.com`. */
    name: string;
    /** The permission's own pattern, which removes it. */
    pattern: string;
};

// A person can allow every site at once in the browser's own settings.
const EVERY_SITE = new Set(['<all_urls>', '*://*/*']);

function toName(pattern: string): string {
    return EVERY_SITE.has(pattern)
        ? 'Every site'
        : pattern.replace(/\/\*$/, '');
}

/** The sites that a person allowed, from the permission patterns, sorted by name. */
export function toSites(patterns: readonly string[]): Site[] {
    return patterns
        .map((pattern) => ({ name: toName(pattern), pattern }))
        .sort((a, b) => a.name.localeCompare(b.name));
}
