import { describe, expect, it } from 'vitest';

import {
    arrangeColumns,
    moveColumn,
    orderColumns,
    pinColumn,
    placeColumn,
    selectRows,
    showColumn,
    toggleSort,
    type DataColumn,
} from './view';

type Track = {
    id: string;
    title: string;
    artist: string;
    seconds: number | null;
    genre: string;
};

const TRACKS: Track[] = [
    {
        id: 'a',
        title: 'Track 10',
        artist: 'Lumen Fields',
        seconds: 245,
        genre: 'Ambient',
    },
    {
        id: 'b',
        title: 'Track 2',
        artist: 'The Quiet Hours',
        seconds: null,
        genre: 'Folk',
    },
    {
        id: 'c',
        title: 'Glass Harbour',
        artist: 'Lumen Fields',
        seconds: 61,
        genre: 'Ambient',
    },
    {
        id: 'd',
        title: 'Northern Static',
        artist: 'Ödland',
        seconds: 1200,
        genre: 'Ambient folk',
    },
];

const COLUMNS: DataColumn<Track>[] = [
    { id: 'title', value: (track) => track.title, filter: 'text' },
    { id: 'artist', value: (track) => track.artist },
    { id: 'seconds', value: (track) => track.seconds, searchable: false },
    { id: 'genre', value: (track) => track.genre, filter: 'options' },
];

const IDS = COLUMNS.map((column) => column.id);
const getKey = (track: Track) => track.id;
const titles = (tracks: Track[]) => tracks.map((track) => track.title);

describe('orderColumns', () => {
    it('puts the columns in the order of the view', () => {
        expect(orderColumns(IDS, ['genre', 'title'])).toEqual([
            'genre',
            'title',
            'artist',
            'seconds',
        ]);
    });

    it('drops an ID that no column has', () => {
        expect(orderColumns(IDS, ['album', 'genre'])).toEqual([
            'genre',
            'title',
            'artist',
            'seconds',
        ]);
    });

    it('keeps the column order without a view order', () => {
        expect(orderColumns(IDS)).toEqual(IDS);
    });
});

describe('arrangeColumns', () => {
    it('leaves out the hidden columns', () => {
        expect(arrangeColumns(IDS, { hidden: ['artist'] }).middle).toEqual([
            'title',
            'seconds',
            'genre',
        ]);
    });

    it('puts pinned columns in their groups in view order', () => {
        const view = {
            order: ['genre', 'title'],
            pinned: { start: ['title', 'genre'], end: ['seconds'] },
        };
        expect(arrangeColumns(IDS, view)).toEqual({
            start: ['genre', 'title'],
            middle: ['artist'],
            end: ['seconds'],
        });
    });
});

describe('moveColumn', () => {
    it('moves a column one place toward the end', () => {
        expect(moveColumn(IDS, {}, 'title', 1).order).toEqual([
            'artist',
            'title',
            'seconds',
            'genre',
        ]);
    });

    it('moves past a hidden column', () => {
        const view = moveColumn(IDS, { hidden: ['artist'] }, 'title', 1);
        expect(arrangeColumns(IDS, view).middle).toEqual([
            'seconds',
            'title',
            'genre',
        ]);
    });

    it('keeps the view when the column is first in its group', () => {
        const view = { pinned: { start: ['artist'] } };
        expect(moveColumn(IDS, view, 'title', -1)).toBe(view);
    });

    it('keeps a pinned column among the pinned columns', () => {
        const view = { pinned: { end: ['seconds'] } };
        expect(moveColumn(IDS, view, 'genre', 1)).toBe(view);
    });
});

describe('placeColumn', () => {
    it('puts a column before the target', () => {
        expect(placeColumn(IDS, {}, 'genre', 'artist', 'before').order).toEqual(
            ['title', 'genre', 'artist', 'seconds']
        );
    });

    it('keeps the view when the column drops on itself', () => {
        const view = {};
        expect(placeColumn(IDS, view, 'genre', 'genre', 'after')).toBe(view);
    });
});

describe('pinColumn', () => {
    it('moves a column from the start to the end', () => {
        const view = pinColumn(
            { pinned: { start: ['title'] } },
            'title',
            'end'
        );
        expect(view.pinned).toEqual({ start: [], end: ['title'] });
    });

    it('unpins the column before when it pins another, so one column at most stays pinned', () => {
        const view = pinColumn(
            { pinned: { start: ['title'] } },
            'genre',
            'start'
        );
        expect(view.pinned).toEqual({ start: ['genre'], end: [] });
    });

    it('keeps the pin of another column when it unpins one', () => {
        const view = pinColumn(
            { pinned: { start: ['title'], end: ['plays'] } },
            'plays',
            null
        );
        expect(view.pinned).toEqual({ start: ['title'], end: [] });
    });

    it('unpins a column with null', () => {
        const view = pinColumn({ pinned: { start: ['title'] } }, 'title', null);
        expect(view.pinned).toEqual({ start: [], end: [] });
    });
});

describe('showColumn', () => {
    it('shows a hidden column again', () => {
        expect(
            showColumn({ hidden: ['artist', 'genre'] }, 'artist', true).hidden
        ).toEqual(['genre']);
    });

    it('hides a column once', () => {
        expect(
            showColumn({ hidden: ['artist'] }, 'artist', false).hidden
        ).toEqual(['artist']);
    });
});

describe('toggleSort', () => {
    it('sorts up at first', () => {
        expect(toggleSort({}, 'title').sort).toEqual({
            column: 'title',
            direction: 'ascending',
        });
    });

    it('turns the sort around on a repeat', () => {
        const view = toggleSort(toggleSort({}, 'title'), 'title');
        expect(view.sort?.direction).toBe('descending');
    });

    it('sorts a new column up', () => {
        const view = {
            sort: { column: 'title', direction: 'descending' as const },
        };
        expect(toggleSort(view, 'artist').sort).toEqual({
            column: 'artist',
            direction: 'ascending',
        });
    });
});

describe('selectRows', () => {
    it('sorts numbers in text by value', () => {
        const view = {
            sort: { column: 'title', direction: 'ascending' as const },
        };
        expect(titles(selectRows(TRACKS, COLUMNS, view, getKey).body)).toEqual([
            'Glass Harbour',
            'Northern Static',
            'Track 2',
            'Track 10',
        ]);
    });

    it('sorts numbers by size', () => {
        const view = {
            sort: { column: 'seconds', direction: 'descending' as const },
        };
        expect(titles(selectRows(TRACKS, COLUMNS, view, getKey).body)).toEqual([
            'Northern Static',
            'Track 10',
            'Glass Harbour',
            'Track 2',
        ]);
    });

    it('puts empty values last when the sort goes up', () => {
        const view = {
            sort: { column: 'seconds', direction: 'ascending' as const },
        };
        expect(
            titles(selectRows(TRACKS, COLUMNS, view, getKey).body).at(-1)
        ).toBe('Track 2');
    });

    it('keeps equal rows in their order', () => {
        const view = {
            sort: { column: 'artist', direction: 'ascending' as const },
        };
        expect(
            titles(selectRows(TRACKS, COLUMNS, view, getKey).body).slice(0, 2)
        ).toEqual(['Track 10', 'Glass Harbour']);
    });

    it('filters a text column by text in any case', () => {
        const view = { filters: { title: 'TRACK' } };
        expect(titles(selectRows(TRACKS, COLUMNS, view, getKey).body)).toEqual([
            'Track 10',
            'Track 2',
        ]);
    });

    it('filters an options column by the whole value', () => {
        const view = { filters: { genre: 'Ambient' } };
        expect(titles(selectRows(TRACKS, COLUMNS, view, getKey).body)).toEqual([
            'Track 10',
            'Glass Harbour',
        ]);
    });

    it('matches an option with spaces at its ends as it is', () => {
        const tracks = [
            ...TRACKS,
            {
                id: 'e',
                title: 'Tin Roof',
                artist: 'Marlow Kite',
                seconds: 190,
                genre: ' Folk ',
            },
        ];
        const view = { filters: { genre: ' Folk ' } };
        expect(titles(selectRows(tracks, COLUMNS, view, getKey).body)).toEqual([
            'Tin Roof',
        ]);
    });

    it('ignores a filter of spaces', () => {
        const view = { filters: { title: '  ' } };
        expect(selectRows(TRACKS, COLUMNS, view, getKey).body).toHaveLength(4);
    });

    it('finds a search in any searchable column', () => {
        const view = { search: 'ödland' };
        expect(titles(selectRows(TRACKS, COLUMNS, view, getKey).body)).toEqual([
            'Northern Static',
        ]);
    });

    it('skips a column that is not searchable', () => {
        const view = { search: '1200' };
        expect(selectRows(TRACKS, COLUMNS, view, getKey).body).toEqual([]);
    });

    it('keeps pinned rows out of the filters, in the order of their keys', () => {
        const view = {
            filters: { title: 'glass' },
            pinnedRows: { top: ['d', 'b'], bottom: ['a'] },
        };
        const rows = selectRows(TRACKS, COLUMNS, view, getKey);
        expect([
            titles(rows.top),
            titles(rows.body),
            titles(rows.bottom),
        ]).toEqual([
            ['Northern Static', 'Track 2'],
            ['Glass Harbour'],
            ['Track 10'],
        ]);
    });

    it('skips a pinned key that no row has', () => {
        const view = { pinnedRows: { top: ['removed'] } };
        expect(selectRows(TRACKS, COLUMNS, view, getKey).top).toEqual([]);
    });
});
