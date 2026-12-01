import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { parseOrThrow } from './parseOrThrow';

const schema = z.object({ id: z.number() });

describe('parseOrThrow', () => {
    it('returns the parsed value and drops unknown keys', () => {
        expect(parseOrThrow(schema, { id: 7, extra: true }, 'lrclib')).toEqual({
            id: 7,
        });
    });

    it('throws invalid_response with the source when the data does not match', () => {
        expect(() => parseOrThrow(schema, { id: '7' }, 'genius')).toThrow(
            expect.objectContaining({
                code: 'invalid_response',
                source: 'genius',
            })
        );
    });
});
