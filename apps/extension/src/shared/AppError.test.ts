import { describe, expect, it } from 'vitest';

import { AppError } from './AppError';

describe('AppError.from', () => {
    it('keeps an AppError as it is', () => {
        const error = new AppError('rate_limited', 'lrclib', {
            retryAfter: 3000,
        });
        expect(AppError.from(error)).toBe(error);
    });

    it('rebuilds an AppError from the plain error that messaging delivers', () => {
        const plain = Object.assign(new Error('lrclib rate_limited'), {
            code: 'rate_limited',
            source: 'lrclib',
            retryAfter: 3000,
        });
        const error = AppError.from(plain);
        expect(error).toBeInstanceOf(AppError);
        expect(error).toMatchObject({
            code: 'rate_limited',
            source: 'lrclib',
            retryAfter: 3000,
        });
    });

    it('turns an unknown code into unexpected', () => {
        const plain = Object.assign(new Error('x'), {
            code: 'teapot',
            source: 'spotify',
        });
        expect(AppError.from(plain)).toMatchObject({
            code: 'unexpected',
            source: 'spotify',
        });
    });

    it('turns an unknown source into extension', () => {
        const plain = Object.assign(new Error('x'), {
            code: 'offline',
            source: 'tidal',
        });
        expect(AppError.from(plain).source).toBe('extension');
    });

    it('turns a thrown string into unexpected from the extension', () => {
        expect(AppError.from('boom')).toMatchObject({
            code: 'unexpected',
            source: 'extension',
        });
    });

    it('keeps the code and source as own enumerable fields for messaging', () => {
        const error = new AppError('offline', 'genius');
        expect(Object.keys(error)).toEqual(
            expect.arrayContaining(['code', 'source'])
        );
    });

    it('keeps the detail across messaging', () => {
        const plain = Object.assign(new Error('spotify sign_in_failed'), {
            code: 'sign_in_failed',
            source: 'spotify',
            detail: 'Authorization page could not be loaded.',
        });
        expect(AppError.from(plain).detail).toBe(
            'Authorization page could not be loaded.'
        );
    });

    it('rebuilds an AppError from the plain data that storage keeps', () => {
        const info = new AppError('sign_in_failed', 'spotify', {
            detail: 'invalid_scope',
        }).toInfo();
        expect(AppError.from(info)).toMatchObject({
            code: 'sign_in_failed',
            source: 'spotify',
            detail: 'invalid_scope',
        });
    });

    it('keeps the message of an error that is not an AppError as its detail', () => {
        expect(AppError.from(new TypeError('Failed to fetch')).detail).toBe(
            'Failed to fetch'
        );
    });
});
