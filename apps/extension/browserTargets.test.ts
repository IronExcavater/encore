import { describe, expect, it } from 'vitest';

import { findMinimums, toBuildTarget } from './browserTargets';

describe('findMinimums', () => {
    it('finds the lowest version of each engine', () =>
        expect(
            findMinimums([
                'chrome 127',
                'chrome 125',
                'firefox 143',
                'firefox 142',
            ])
        ).toEqual({ chrome: '125', firefox: '142' }));
    it('compares versions by number, not by text', () =>
        expect(findMinimums(['safari 26.10', 'safari 26.4'])).toEqual({
            safari: '26.4',
        }));
    it('keeps a version with a point zero', () =>
        expect(findMinimums(['safari 26.1', 'safari 26.0'])).toEqual({
            safari: '26.0',
        }));
    it('takes the start of a range', () =>
        expect(findMinimums(['ios_saf 26.2-26.3'])).toEqual({ ios: '26.2' }));
    it('names Safari on iOS ios', () =>
        expect(findMinimums(['ios_saf 26.0'])).toEqual({ ios: '26.0' }));
    it('leaves out browsers that run no extension', () =>
        expect(
            findMinimums(['samsung 27', 'and_chr 151', 'opera 111'])
        ).toEqual({ opera: '111' }));
    it('gives nothing for an empty list', () =>
        expect(findMinimums([])).toEqual({}));
});

describe('toBuildTarget', () => {
    it('joins each engine to its version', () =>
        expect(toBuildTarget({ chrome: '125', safari: '26.0' })).toEqual([
            'chrome125',
            'safari26.0',
        ]));
});
