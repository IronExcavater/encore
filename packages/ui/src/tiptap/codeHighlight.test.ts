import { describe, expect, it } from 'vitest';

import { formatCodeInfo, nameLanguage, parseCodeInfo } from './codeHighlight';

describe('parseCodeInfo', () => {
    it('reads no language and no title from an empty info string', () => {
        expect(parseCodeInfo('')).toEqual({ language: null, title: null });
    });

    it('reads the language from the first word', () => {
        expect(parseCodeInfo('ts')).toEqual({ language: 'ts', title: null });
    });

    it('reads a title in double quotes after the language', () => {
        expect(parseCodeInfo('ts title="main.ts"')).toEqual({
            language: 'ts',
            title: 'main.ts',
        });
    });

    it('reads a title in single quotes with a space in it', () => {
        expect(parseCodeInfo("bash title='set up.sh'")).toEqual({
            language: 'bash',
            title: 'set up.sh',
        });
    });

    it('reads a title with no language', () => {
        expect(parseCodeInfo('title="setlist.txt"')).toEqual({
            language: null,
            title: 'setlist.txt',
        });
    });
});

describe('formatCodeInfo and parseCodeInfo', () => {
    it('keep a title with both kinds of quote', () => {
        const title = `Sam's "b-side".md`;
        expect(parseCodeInfo(formatCodeInfo('md', title))).toEqual({
            language: 'md',
            title,
        });
    });

    it('keep a backslash in a title', () => {
        const title = 'C:\\music\\set.txt';
        expect(parseCodeInfo(formatCodeInfo(null, title)).title).toBe(title);
    });
});

describe('formatCodeInfo', () => {
    it('writes the language and the title', () => {
        expect(formatCodeInfo('ts', 'main.ts')).toBe('ts title="main.ts"');
    });

    it('writes only the language when there is no title', () => {
        expect(formatCodeInfo('ts', null)).toBe('ts');
    });

    it('writes only the title when there is no language', () => {
        expect(formatCodeInfo(null, 'setlist.txt')).toBe('title="setlist.txt"');
    });

    it('writes a title with a double quote in single quotes', () => {
        expect(formatCodeInfo('md', 'the "b-side".md')).toBe(
            `md title='the "b-side".md'`
        );
    });
});

describe('nameLanguage', () => {
    it('names a language from its short name', () => {
        expect(nameLanguage('ts')).toBe('TypeScript');
    });

    it('keeps the name of a language it does not know', () => {
        expect(nameLanguage('rust')).toBe('rust');
    });

    it('keeps a language that is the name of an object property', () => {
        expect(nameLanguage('constructor')).toBe('constructor');
    });
});
