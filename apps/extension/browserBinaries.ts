import { existsSync } from 'node:fs';
import { posix, win32 } from 'node:path';

type Env = Record<string, string | undefined>;

/** The variable that gives the path of each browser that dev mode can open. */
const PATH_VARIABLES = {
    chrome: 'CHROME_PATH',
    edge: 'EDGE_PATH',
    firefox: 'FIREFOX_PATH',
    opera: 'OPERA_PATH',
} as const;

type DevBrowser = keyof typeof PATH_VARIABLES;

// web-ext finds Chrome and Firefox itself, so only Edge and Opera need a search.
type SearchedBrowser = Exclude<DevBrowser, 'chrome' | 'firefox'>;

// Each pair is a folder variable and the path in it, for an install for all users or for one user.
const WINDOWS_PATHS: Record<SearchedBrowser, [string, string][]> = {
    edge: [
        ['ProgramFiles(x86)', 'Microsoft/Edge/Application/msedge.exe'],
        ['ProgramFiles', 'Microsoft/Edge/Application/msedge.exe'],
        ['LOCALAPPDATA', 'Microsoft/Edge/Application/msedge.exe'],
    ],
    opera: [
        ['LOCALAPPDATA', 'Programs/Opera/opera.exe'],
        ['ProgramFiles', 'Opera/opera.exe'],
    ],
};

const MAC_APPS: Record<SearchedBrowser, string> = {
    edge: 'Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    opera: 'Opera.app/Contents/MacOS/Opera',
};

const LINUX_COMMANDS: Record<SearchedBrowser, string[]> = {
    edge: ['microsoft-edge', 'microsoft-edge-stable'],
    opera: ['opera'],
};

function listCandidates(
    browser: SearchedBrowser,
    platform: NodeJS.Platform,
    env: Env
): string[] {
    if (platform === 'win32') {
        return WINDOWS_PATHS[browser].flatMap(([variable, file]) => {
            const folder = env[variable];
            return folder ? [win32.join(folder, file)] : [];
        });
    }
    if (platform === 'darwin') {
        const folders = [
            '/Applications',
            posix.join(env.HOME ?? '/', 'Applications'),
        ];
        return folders.map((folder) => posix.join(folder, MAC_APPS[browser]));
    }
    const folders = (env.PATH ?? '').split(posix.delimiter).filter(Boolean);
    return folders.flatMap((folder) =>
        LINUX_COMMANDS[browser].map((command) => posix.join(folder, command))
    );
}

function findBinary(
    browser: DevBrowser,
    platform: NodeJS.Platform,
    env: Env,
    exists: (path: string) => boolean
): string | undefined {
    const variable = PATH_VARIABLES[browser];
    const path = env[variable];
    if (path) {
        if (!exists(path))
            throw new Error(`${variable} is ${path}, but no file is there.`);
        return path;
    }
    if (browser === 'chrome' || browser === 'firefox') return undefined;
    return listCandidates(browser, platform, env).find(exists);
}

/** Finds each browser that dev mode can open: first from its `<BROWSER>_PATH` variable, then in its usual install folders. */
export function findBinaries(
    platform: NodeJS.Platform = process.platform,
    env: Env = process.env,
    exists: (path: string) => boolean = existsSync
): Partial<Record<DevBrowser, string>> {
    const browsers = Object.keys(PATH_VARIABLES) as DevBrowser[];
    return Object.fromEntries(
        browsers.flatMap((browser) => {
            const path = findBinary(browser, platform, env, exists);
            return path === undefined ? [] : [[browser, path]];
        })
    );
}
