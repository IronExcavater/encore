import { describe, expect, it } from 'vitest';

import { closingMenuSession } from '@encore/capture/fixtures';

import { readBoxes } from './readBoxes';

describe('readBoxes', () => {
    it('gives only the targets that have a box in the frame', () => {
        expect(readBoxes(closingMenuSession({ fixed: false }), 10)).toEqual([
            { x: 495, y: 40, width: 90, height: 32, label: 'Album options' },
        ]);
    });

    it('gives no boxes for a frame that the capture does not have', () => {
        expect(readBoxes(closingMenuSession({ fixed: false }), 99)).toEqual([]);
    });
});
