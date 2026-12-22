import { describe, expect, it } from 'vitest';

import { toSitePattern } from './requestSite';

describe('toSitePattern', () => {
    it('leaves out the port, which Firefox match patterns refuse', () => {
        expect(toSitePattern('http://localhost:6006')).toBe(
            'http://localhost/*'
        );
    });

    it('keeps the scheme and the host of a site', () => {
        expect(toSitePattern('https://app.example.com')).toBe(
            'https://app.example.com/*'
        );
    });
});
