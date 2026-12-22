import { describe, expect, it } from 'vitest';

import { toSites } from './toSites';

describe('toSites', () => {
    it('turns the allowed patterns into sorted origins without all URLs', () => {
        expect(
            toSites([
                'http://localhost:6006/*',
                '<all_urls>',
                'https://a.dev/*',
            ])
        ).toEqual(['http://localhost:6006', 'https://a.dev']);
    });

    it('gives no sites for no patterns', () => {
        expect(toSites([])).toEqual([]);
    });
});
