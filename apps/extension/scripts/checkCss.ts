// Checks the built CSS against .browserslistrc with doiuse, and fails on a feature that a listed browser lacks.
// Run it after a build: node scripts/checkCss.ts
import { globSync, readFileSync } from 'node:fs';

import browserslist from 'browserslist';
import doiuse from 'doiuse';
import postcss from 'postcss';

// Each feature here is an enhancement that a browser without it skips, so the page still works there.
const IGNORED_FEATURES = [
    // Each ui- font has a generic font after it, like monospace.
    'extended-system-fonts',
    // Safari on iOS has no pointer, so a cursor, a resize handle and a text selection colour have no use there.
    'css3-cursors',
    'css-resize',
    'css-selection',
    // Safari on a desktop has no touch screen.
    'css-touch-action',
    // Firefox shows its own autofill colour.
    'css-autofill',
    // A browser without scrollbar styles shows its own scrollbar.
    'css-scrollbar',
    // A browser without font-size-adjust gets a smaller monospace font from an @supports block in theme.css.
    'font-size-adjust',
];

// Our copy of Browserslist resolves the list, because doiuse's own copy can hold other versions.
const browsers = browserslist();
const files = globSync('.output/*/**/*.css');
const problems = new Set<string>();

if (files.length === 0) {
    console.error('No CSS in .output. Build the extension first.');
    process.exit(1);
}

for (const file of files) {
    const check = doiuse({
        browsers,
        ignore: IGNORED_FEATURES,
        onFeatureUsage: ({ feature, featureData, message }) => {
            // Caniuse calls a feature partial for small gaps, so only a browser with no support fails the check.
            if (featureData?.missing) problems.add(`${feature}: ${message}`);
        },
    });
    // The CLI reads a file in chunks and breaks minified CSS, so PostCSS reads each file whole.
    await postcss([check]).process(readFileSync(file, 'utf8'), { from: file });
}

for (const problem of problems) console.error(problem);
console.log(
    `Checked ${files.length} CSS files for ${browsers.length} browser versions: ${problems.size} problems.`
);
process.exitCode = problems.size > 0 ? 1 : 0;
