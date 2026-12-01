import { describe, expect, it } from 'vitest';

import { matchRoute, toGeniusUrl } from './routes';

const at = (path: string) =>
    new URL(`https://encore.example.workers.dev${path}`);

describe('matchRoute', () => {
    it('matches a search with its query', () => {
        expect(matchRoute(at('/api/genius/search?q=Espresso'))).toEqual({
            kind: 'search',
            query: 'Espresso',
        });
    });

    it('rejects a search with an empty query', () => {
        expect(matchRoute(at('/api/genius/search?q='))).toBeNull();
    });

    it('rejects a search with no query', () => {
        expect(matchRoute(at('/api/genius/search'))).toBeNull();
    });

    it('takes a query of 200 characters', () => {
        expect(
            matchRoute(at(`/api/genius/search?q=${'a'.repeat(200)}`))
        ).not.toBeNull();
    });

    it('rejects a query of 201 characters', () => {
        expect(
            matchRoute(at(`/api/genius/search?q=${'a'.repeat(201)}`))
        ).toBeNull();
    });

    it('matches a song by its id', () => {
        expect(matchRoute(at('/api/genius/songs/10364442'))).toEqual({
            kind: 'song',
            id: '10364442',
        });
    });

    it('matches an artist and an album by their ids', () => {
        expect(matchRoute(at('/api/genius/artists/1477'))).toEqual({
            kind: 'artist',
            id: '1477',
        });
        expect(matchRoute(at('/api/genius/albums/1185049'))).toEqual({
            kind: 'album',
            id: '1185049',
        });
    });

    it('rejects an id with letters', () => {
        expect(matchRoute(at('/api/genius/songs/12a'))).toBeNull();
    });

    it('rejects an extra segment after the id', () => {
        expect(matchRoute(at('/api/genius/songs/123/lyrics'))).toBeNull();
    });

    it('rejects any other Genius path', () => {
        expect(matchRoute(at('/api/genius/annotations/1'))).toBeNull();
    });

    it('rejects a path outside the Genius routes', () => {
        expect(matchRoute(at('/'))).toBeNull();
    });
});

describe('toGeniusUrl', () => {
    it('asks Genius for plain text on a song', () => {
        expect(toGeniusUrl({ kind: 'song', id: '123' })).toBe(
            'https://api.genius.com/songs/123?text_format=plain'
        );
    });

    it('asks Genius for plain text on an artist and an album', () => {
        expect(toGeniusUrl({ kind: 'artist', id: '1477' })).toBe(
            'https://api.genius.com/artists/1477?text_format=plain'
        );
        expect(toGeniusUrl({ kind: 'album', id: '1185049' })).toBe(
            'https://api.genius.com/albums/1185049?text_format=plain'
        );
    });

    it('encodes the search query', () => {
        expect(toGeniusUrl({ kind: 'search', query: 'AC/DC' })).toBe(
            'https://api.genius.com/search?q=AC%2FDC'
        );
    });
});
