import { describe, expect, it } from 'vitest';

import { hasPermission } from './hasPermission';

describe('hasPermission', () => {
    it('gives a signed-in account a scope that its sign-in has', () => {
        expect(hasPermission('signed_in', [], 'user-read-playback-state')).toBe(
            true
        );
    });

    it('refuses a scope that the sign-in lacks', () => {
        expect(
            hasPermission(
                'signed_in',
                ['user-read-playback-state'],
                'user-read-playback-state'
            )
        ).toBe(false);
    });

    it('refuses every scope to a person who is signed out', () => {
        expect(
            hasPermission('signed_out', [], 'user-read-playback-state')
        ).toBe(false);
    });

    it('refuses every scope while the sign-in status loads', () => {
        expect(hasPermission('loading', [], 'user-read-playback-state')).toBe(
            false
        );
    });
});
