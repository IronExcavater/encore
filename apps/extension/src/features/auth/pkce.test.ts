import { describe, expect, it } from 'vitest';

import { createVerifier, toCodeChallenge } from './pkce';

describe('PKCE', () => {
    // The example from RFC 7636, appendix B.
    it('makes the S256 challenge from the verifier', async () => {
        expect(
            await toCodeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')
        ).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
    });

    it('makes a 64 character verifier from unreserved characters', () => {
        expect(createVerifier()).toMatch(/^[A-Za-z0-9\-._~]{64}$/);
    });

    it('makes a new verifier each time', () => {
        expect(createVerifier()).not.toBe(createVerifier());
    });
});
