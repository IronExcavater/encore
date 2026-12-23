import { describe, expect, it } from 'vitest';

import { closingMenuSession } from '@encore/capture/fixtures';

import { readRows } from './readRows';

describe('readRows', () => {
    it('shows how far the menu moved since the frame before', () => {
        const row = readRows(closingMenuSession({ fixed: false }), 3).find(
            (item) => item.name === 'Column menu'
        );
        expect(row?.delta?.x).toBeCloseTo(90 / 7, 1);
    });

    it('shows no change at the first frame', () => {
        const rows = readRows(closingMenuSession({ fixed: false }), 0);
        expect(rows.every((row) => row.delta === null)).toBe(true);
    });

    it('shows no change for a target that left the page', () => {
        const row = readRows(closingMenuSession({ fixed: false }), 10).find(
            (item) => item.name === 'Column menu'
        );
        expect([row?.sample, row?.delta]).toEqual([null, null]);
    });

    it('has one row for each target', () => {
        expect(readRows(closingMenuSession({ fixed: false }), 4)).toHaveLength(
            3
        );
    });
});
