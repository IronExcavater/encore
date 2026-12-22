// Encore asks for each site as `<origin>/*`, and the manifest's own pattern is no site that a person allowed.
const ALL_URLS = '<all_urls>';

/** The sites that a person allowed, like `https://example.com`, from the permission patterns, sorted. */
export function toSites(origins: readonly string[]): string[] {
    return origins
        .filter((origin) => origin !== ALL_URLS)
        .map((origin) => origin.replace(/\/\*$/, ''))
        .sort();
}
