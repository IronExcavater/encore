import { describe, expect, it } from 'vitest';

import { filterCommands, SLASH_COMMANDS } from './commands';

const labelsFor = (query: string) =>
    filterCommands(SLASH_COMMANDS, query).map((command) => command.label);

describe('filterCommands', () => {
    it('gives every command for an empty query', () => {
        expect(labelsFor('')).toHaveLength(SLASH_COMMANDS.length);
    });

    it('finds a command by the start of its label', () => {
        expect(labelsFor('quo')).toEqual(['Quote']);
    });

    it('finds a command by another word for it', () => {
        expect(labelsFor('todo')).toEqual(['Task list']);
    });

    it('ignores case and spaces around the query', () => {
        expect(labelsFor('  DIVIDER ')).toEqual(['Divider']);
    });

    it('puts a command that starts with the query before one that only contains it', () => {
        // "ordered" starts with the query, and "unordered" and "separator" only contain it.
        expect(labelsFor('or')).toEqual([
            'Numbered list',
            'Bulleted list',
            'Divider',
        ]);
    });

    it('gives no command for a query that matches nothing', () => {
        expect(labelsFor('lyrics')).toEqual([]);
    });
});
