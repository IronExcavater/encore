/** The lowest version of each engine in a Browserslist result, like `{ chrome: '125', safari: '26.0' }`. */
export type Minimums = Partial<Record<Engine, string>>;

type Engine = 'chrome' | 'edge' | 'firefox' | 'opera' | 'safari' | 'ios';

// Browserslist names the extension's engines like this. Others, like Samsung Internet, run no extension.
const ENGINES: Readonly<Record<string, Engine>> = {
    chrome: 'chrome',
    edge: 'edge',
    firefox: 'firefox',
    opera: 'opera',
    safari: 'safari',
    ios_saf: 'ios',
};

/** Finds the lowest version of each engine in a Browserslist result, like `['chrome 126', 'chrome 125']`. */
export function findMinimums(browsers: readonly string[]): Minimums {
    const minimums: Minimums = {};
    for (const entry of browsers) {
        const [name = '', range = ''] = entry.split(' ');
        const engine = ENGINES[name];
        // A range like 16.6-16.7 starts at its first version.
        const version = range.split('-')[0] ?? '';
        if (!engine || version === '') continue;
        const current = minimums[engine];
        if (current === undefined || compareVersions(version, current) < 0) {
            minimums[engine] = version;
        }
    }
    return minimums;
}

/** Writes the minimums as a Vite build target, like `['chrome125', 'safari26.0']`. */
export function toBuildTarget(minimums: Minimums): string[] {
    return Object.entries(minimums).map(
        ([engine, version]) => `${engine}${version}`
    );
}

function compareVersions(a: string, b: string): number {
    const left = a.split('.').map(Number);
    const right = b.split('.').map(Number);
    for (let index = 0; index < Math.max(left.length, right.length); index++) {
        const difference = (left[index] ?? 0) - (right[index] ?? 0);
        if (difference !== 0) return difference;
    }
    return 0;
}
