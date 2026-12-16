import { describe, expect, it } from 'vitest';

import { findUnshown, type SessionToast } from './sessionToasts';

const PERMISSIONS: SessionToast = {
    id: 'permissions',
    key: 'user-modify-playback-state user-read-playback-state',
    title: 'Encore needs new Spotify permissions',
};

describe('findUnshown', () => {
    it('gives a toast that this session has not shown', () => {
        expect(findUnshown([PERMISSIONS], {})).toEqual([PERMISSIONS]);
    });

    it('leaves out a toast that this session showed with the same key', () => {
        expect(
            findUnshown([PERMISSIONS], { permissions: PERMISSIONS.key })
        ).toEqual([]);
    });

    it('gives a toast again when its key changes', () => {
        expect(
            findUnshown([PERMISSIONS], {
                permissions: 'user-read-playback-state',
            })
        ).toEqual([PERMISSIONS]);
    });

    it('leaves out a feature that has no toast', () => {
        expect(findUnshown([null], {})).toEqual([]);
    });
});
