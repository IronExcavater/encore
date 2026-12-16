import { describe, expect, it } from 'vitest';

import { toPromptKey } from './promptKey';

describe('toPromptKey', () => {
    it('gives the same key for the same scopes in any order', () => {
        expect(
            toPromptKey([
                'user-modify-playback-state',
                'user-read-playback-state',
            ])
        ).toBe(
            toPromptKey([
                'user-read-playback-state',
                'user-modify-playback-state',
            ])
        );
    });

    it('gives another key when another scope goes missing', () => {
        expect(toPromptKey(['user-read-playback-state'])).not.toBe(
            toPromptKey(['user-modify-playback-state'])
        );
    });

    it('gives an empty key when no scope is missing', () => {
        expect(toPromptKey([])).toBe('');
    });
});
