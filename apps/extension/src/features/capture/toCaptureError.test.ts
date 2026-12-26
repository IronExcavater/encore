import { describe, expect, it } from 'vitest';

import { AppError } from '@/shared/AppError';

import { toCaptureError } from './toCaptureError';

describe('toCaptureError', () => {
    it.each([
        'Cannot access a chrome:// URL',
        'The extensions gallery cannot be scripted.',
        'Cannot access contents of the page. Extension manifest must request permission to access the respective host.',
        'Missing host permission for the tab',
        'Frame with ID 0 is showing error page',
    ])('names "%s" a page that Encore can\'t capture', (message) => {
        const error = toCaptureError(new Error(message));
        expect([error.code, error.source, error.detail]).toEqual([
            'unsupported_page',
            'browser',
            message,
        ]);
    });

    it.each([
        'Could not establish connection. Receiving end does not exist.',
        'The message port closed before a response was received.',
    ])('names "%s" a lost capture', (message) => {
        expect(toCaptureError(new Error(message)).code).toBe('capture_lost');
    });

    it("names a tab that closed one the browser can't find", () => {
        const error = toCaptureError(new Error('No tab with id: 1'));
        expect([error.code, error.source]).toEqual(['not_found', 'browser']);
    });

    it('keeps an AppError as it is', () => {
        const error = new AppError('forbidden', 'browser');
        expect(toCaptureError(error)).toBe(error);
    });

    it('treats anything else as a bug', () => {
        expect(toCaptureError(new Error('x is undefined')).code).toBe(
            'unexpected'
        );
    });
});
