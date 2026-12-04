import { describe, expect, it } from 'vitest';

import { createNounMatcher, type NounNames } from './nouns';

const DAFT_PUNK = { match: 'Daft Punk' };
const BEYONCE = { match: 'Beyoncé' };

// The words that each match covers, so a test reads as text.
function findWords(nouns: NounNames[], text: string): string[] {
    return createNounMatcher(nouns)(text).map(({ start, end }) =>
        text.slice(start, end)
    );
}

describe('createNounMatcher', () => {
    it('finds a noun in a sentence', () =>
        expect(findWords([DAFT_PUNK], 'Daft Punk made Discovery.')).toEqual([
            'Daft Punk',
        ]));
    it('finds every noun in order', () =>
        expect(
            findWords(
                [DAFT_PUNK, BEYONCE],
                'Beyoncé and Daft Punk, then Beyoncé again'
            )
        ).toEqual(['Beyoncé', 'Daft Punk', 'Beyoncé']));
    it('gives the noun that matched', () => {
        const [match] = createNounMatcher([DAFT_PUNK, BEYONCE])('Hi Beyoncé');
        expect(match?.noun).toBe(BEYONCE);
    });
    it('finds nothing in text without nouns', () =>
        expect(findWords([DAFT_PUNK], 'Homework, 1997')).toEqual([]));
    it('finds nothing in empty text', () =>
        expect(findWords([DAFT_PUNK], '')).toEqual([]));
    it('finds nothing with an empty list', () =>
        expect(findWords([], 'Daft Punk')).toEqual([]));
    it('skips a noun with an empty name', () =>
        expect(findWords([{ match: ' ' }], 'Daft Punk')).toEqual([]));

    describe('case and accents', () => {
        it('ignores case', () =>
            expect(findWords([DAFT_PUNK], 'DAFT PUNK live')).toEqual([
                'DAFT PUNK',
            ]));
        it('matches text without the accent of the noun', () =>
            expect(findWords([BEYONCE], 'Beyonce sang')).toEqual(['Beyonce']));
        it('matches text with an accent that the noun has not', () =>
            expect(findWords([{ match: 'Bjork' }], 'BJÖRK sang')).toEqual([
                'BJÖRK',
            ]));
        it('matches a Greek final sigma in capitals', () =>
            expect(findWords([{ match: 'Σάκης' }], 'ΣΑΚΗΣ live')).toEqual([
                'ΣΑΚΗΣ',
            ]));
        it('matches an accent written as a separate mark', () =>
            expect(findWords([BEYONCE], 'Beyoncé sang')).toEqual(['Beyoncé']));
        it('keeps the indexes of the text after a separate mark', () =>
            expect(
                findWords([BEYONCE, DAFT_PUNK], 'Beyoncé and Daft Punk')
            ).toEqual(['Beyoncé', 'Daft Punk']));
    });

    describe('word edges', () => {
        it('skips a noun inside a longer word', () =>
            expect(findWords([{ match: 'Muse' }], 'Museum and Amuse')).toEqual(
                []
            ));
        it('skips a noun before an accented letter', () =>
            expect(findWords([{ match: 'Cafe' }], 'Caféé')).toEqual([]));
        it('matches a noun between punctuation', () =>
            expect(findWords([DAFT_PUNK], '(Daft Punk), "Daft Punk"!')).toEqual(
                ['Daft Punk', 'Daft Punk']
            ));
        it('matches a noun at the start and the end of the text', () =>
            expect(findWords([{ match: 'Air' }], 'Air or Air')).toEqual([
                'Air',
                'Air',
            ]));
        it('matches a noun with punctuation in its name', () =>
            expect(
                findWords(
                    [{ match: 'AC/DC' }, { match: 'P!nk' }],
                    'AC/DC, P!nk.'
                )
            ).toEqual(['AC/DC', 'P!nk']));
        it('matches a noun that starts with punctuation', () =>
            expect(findWords([{ match: '!!!' }], 'I saw !!! live')).toEqual([
                '!!!',
            ]));
        it('matches a noun in a script with no spaces between words', () =>
            expect(
                findWords([{ match: '宇多田ヒカル' }], '宇多田ヒカルの曲')
            ).toEqual(['宇多田ヒカル']));
    });

    describe('possessives and plurals', () => {
        it('matches a noun with an apostrophe and s', () =>
            expect(findWords([DAFT_PUNK], "Daft Punk's helmets")).toEqual([
                'Daft Punk',
            ]));
        it('matches a noun with a typographic apostrophe', () =>
            expect(findWords([BEYONCE], 'Beyoncé’s tour')).toEqual([
                'Beyoncé',
            ]));
        it('matches a noun that ends in s with an apostrophe', () =>
            expect(
                findWords([{ match: 'Beatles' }], "the Beatles' songs")
            ).toEqual(['Beatles']));
        it('matches a plural of a noun with one word', () =>
            expect(findWords([{ match: 'Beatle' }], 'two Beatles')).toEqual([
                'Beatles',
            ]));
        it('matches a plural of a noun with two words', () =>
            expect(findWords([DAFT_PUNK], 'two Daft Punks')).toEqual([
                'Daft Punks',
            ]));
        it('skips a noun with more letters than a plural s', () =>
            expect(findWords([{ match: 'Air' }], 'Airy and Aires')).toEqual(
                []
            ));
    });

    describe('overlaps', () => {
        it('takes the longest noun at a place', () =>
            expect(
                findWords([{ match: 'Daft' }, DAFT_PUNK], 'Daft Punk')
            ).toEqual(['Daft Punk']));
        it('takes the longest noun whatever the order of the list', () =>
            expect(
                findWords([DAFT_PUNK, { match: 'Daft' }], 'Daft Punk')
            ).toEqual(['Daft Punk']));
        it('falls back to a shorter noun when the longer one does not fit', () =>
            expect(
                findWords([{ match: 'Daft' }, DAFT_PUNK], 'Daft Punks Daft')
            ).toEqual(['Daft Punks', 'Daft']));
        it('skips a noun that starts inside an earlier match', () =>
            expect(
                findWords(
                    [{ match: 'Simon and Garfunkel' }, { match: 'Garfunkel' }],
                    'Simon and Garfunkel'
                )
            ).toEqual(['Simon and Garfunkel']));
        it('takes the first noun when two have the same name', () => {
            const first = { match: 'Bush' };
            const [match] = createNounMatcher([first, { match: 'Bush' }])(
                'Bush'
            );
            expect(match?.noun).toBe(first);
        });
    });

    describe('aliases', () => {
        const prince = { match: 'Prince', aliases: ['The Artist'] };
        it('matches an alias', () =>
            expect(findWords([prince], 'The Artist played')).toEqual([
                'The Artist',
            ]));
        it('gives the noun of the alias', () => {
            const [match] = createNounMatcher([prince])('The Artist');
            expect(match?.noun).toBe(prince);
        });
        it('still matches the name', () =>
            expect(findWords([prince], 'Prince played')).toEqual(['Prince']));
    });

    describe('a long list', () => {
        const nouns = Array.from({ length: 5000 }, (_, number) => ({
            match: `Artist ${number}`,
        }));
        it('finds the right noun among 5,000', () =>
            expect(
                findWords(nouns, 'Artist 4999 and Artist 12 on tour')
            ).toEqual(['Artist 4999', 'Artist 12']));
        it('skips a name that is not in the list of 5,000', () =>
            expect(findWords(nouns, 'Artist 5000')).toEqual([]));
    });
});
