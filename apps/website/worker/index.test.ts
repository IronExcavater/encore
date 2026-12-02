import { afterEach, describe, expect, it, vi } from 'vitest';

import { createWorld } from './testing';

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the Worker', () => {
    it('answers an unknown API path with a JSON 404', async () => {
        const response = await createWorld().call('/api/weather');
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({
            error: {
                code: 'not_found',
                message: 'No API answers at this path.',
            },
        });
    });

    it('tells clients not to keep an API error', async () => {
        const response = await createWorld().call('/api/weather');
        expect(response.headers.get('Cache-Control')).toBe('no-store');
    });
});
