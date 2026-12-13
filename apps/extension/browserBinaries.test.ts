import { describe, expect, it } from 'vitest';

import { findBinaries } from './browserBinaries';

describe('findBinaries', () => {
    it('takes the path from a variable', () =>
        expect(
            findBinaries(
                'win32',
                { EDGE_PATH: 'D:\\Edge\\msedge.exe' },
                () => true
            )
        ).toEqual({ edge: 'D:\\Edge\\msedge.exe' }));
    it('throws when a variable names a file that is not there', () =>
        expect(() =>
            findBinaries(
                'linux',
                { OPERA_PATH: '/opt/opera/opera' },
                () => false
            )
        ).toThrow('OPERA_PATH is /opt/opera/opera, but no file is there.'));
    it('finds Opera in the Windows folder of one user', () =>
        expect(
            findBinaries(
                'win32',
                {
                    LOCALAPPDATA: 'C:\\Users\\sam\\AppData\\Local',
                    ProgramFiles: 'C:\\Program Files',
                },
                (path) =>
                    path ===
                    'C:\\Users\\sam\\AppData\\Local\\Programs\\Opera\\opera.exe'
            )
        ).toEqual({
            opera: 'C:\\Users\\sam\\AppData\\Local\\Programs\\Opera\\opera.exe',
        }));
    it('skips a Windows folder whose variable is not set', () =>
        expect(
            findBinaries(
                'win32',
                { ProgramFiles: 'C:\\Program Files' },
                () => true
            )
        ).toEqual({
            edge: 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
            opera: 'C:\\Program Files\\Opera\\opera.exe',
        }));
    it('finds Edge in the Applications folder of the home folder on macOS', () =>
        expect(
            findBinaries('darwin', { HOME: '/Users/sam' }, (path) =>
                path.startsWith('/Users/sam/Applications/Microsoft Edge.app')
            )
        ).toEqual({
            edge: '/Users/sam/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        }));
    it('finds Edge on the Linux PATH by its stable command', () =>
        expect(
            findBinaries(
                'linux',
                { PATH: '/usr/local/bin:/usr/bin' },
                (path) => path === '/usr/bin/microsoft-edge-stable'
            )
        ).toEqual({ edge: '/usr/bin/microsoft-edge-stable' }));
    it('leaves Chrome and Firefox to web-ext when no variable names them', () =>
        expect(
            findBinaries('linux', { PATH: '/usr/bin' }, () => false)
        ).toEqual({}));
    it('finds nothing on Linux with an empty PATH', () =>
        expect(findBinaries('linux', {}, () => true)).toEqual({}));
});
