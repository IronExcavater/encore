import { describe, expect, it } from 'vitest';

import { toSites } from './toSites';

describe('toSites', () => {
    it('names each site by its origin and sorts them', () => {
        expect(toSites(['http://localhost/*', 'https://a.dev/*'])).toEqual([
            { name: 'http://localhost', pattern: 'http://localhost/*' },
            { name: 'https://a.dev', pattern: 'https://a.dev/*' },
        ]);
    });

    it.each(['<all_urls>', '*://*/*'])(
        'names a permission for %s as every site',
        (pattern) => {
            expect(toSites([pattern])).toEqual([
                { name: 'Every site', pattern },
            ]);
        }
    );

    it('gives no sites for no patterns', () => {
        expect(toSites([])).toEqual([]);
    });
});
