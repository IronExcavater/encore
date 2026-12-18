import tailwindcss from '@tailwindcss/vite';
import browserslist from 'browserslist';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type UserManifest } from 'wxt';

import { findBinaries } from './browserBinaries';
import { findMinimums, toBuildTarget, type Minimums } from './browserTargets';

// Spotify's terms keep its name out of an app's name, but a description can say what the app works with.
const name = 'Encore: Music Companion';
const description =
    'A companion for Spotify in your browser: playback, your library, playlist tools and hotkeys.';

// Auto Icons writes each size from src/assets/icon.svg to icons/<size>.png.
const iconSizes = [16, 32, 48, 96, 128];
const icons = Object.fromEntries(
    iconSizes.map((size) => [size, `icons/${size}.png`])
);

const panel = 'panel.html';

const HOST_PERMISSIONS = [
    'https://accounts.spotify.com/*',
    'https://api.spotify.com/*',
];

// Spotify accepts only listed redirect URIs, and a dev build takes its ID from this public key.
const DEV_KEY =
    'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAolNRTz7xd923RanlkQqYbuwXm3MmWCqgD0WFBC3/StSGlPZKOpl6des8qzSPRBsYu88x0qIaUe6HTP2OVC0oApdyLCdEkfphoHKg+mdGTLhw3IYpKmg2oPzKQqmxoymmueYk2hqV1ugw4ST1Holm3UQzuJMGMkC6Ye3WGTcdLMv4nfY2KKvWQrRf1dbN9gJ15CTjnch+TGmSm1C3X05ZJqT8i0y9V0HusV5kcZxql9BsnLarFBfqcF7NnX67sVQiQ9In/h97gZBnuB1x6G4/zxnWMoD3w8qn4bmn6xJI6a22k6TqalEmNG0iQXPh1eVVX+mOuBGpKZk/+CDhQPU4QQIDAQAB';
const CHROMIUM_BROWSERS = new Set(['chrome', 'edge', 'opera']);
const STORYBOOK_URL = 'http://localhost:6006';

// The .browserslistrc at the root sets the build target and each store's minimum version, so they can't drift apart.
const MINIMUMS = findMinimums(browserslist());

function readMinimum(engine: keyof Minimums): string {
    const version = MINIMUMS[engine];
    if (version === undefined) {
        throw new Error(`.browserslistrc names no version of ${engine}.`);
    }
    return version;
}

// The panel parts hold only the panel, and each browser below adds its own minimum version.
const sidePanel: UserManifest = {
    permissions: ['storage', 'identity', 'sidePanel'],
    side_panel: { default_path: panel },
};

const sidebar: UserManifest = {
    permissions: ['storage', 'identity'],
    sidebar_action: {
        default_panel: panel,
        default_title: name,
        default_icon: icons,
    },
};

const browserManifests: Record<string, UserManifest> = {
    chrome: {
        ...sidePanel,
        minimum_chrome_version: readMinimum('chrome'),
    },
    edge: {
        ...sidePanel,
        minimum_chrome_version: readMinimum('edge'),
    },
    // Opera's own version numbers are not Chromium's, so its minimum Chromium version is the one that Chrome needs.
    opera: {
        ...sidebar,
        minimum_chrome_version: readMinimum('chrome'),
    },
    firefox: {
        ...sidebar,
        browser_specific_settings: {
            gecko: {
                id: 'encore-companion@extension',
                strict_min_version: `${readMinimum('firefox')}.0`,
                data_collection_permissions: { required: ['none'] },
            },
        },
    },
    // Safari has no side panel, no sidebar and no identity API.
    safari: {
        permissions: ['storage'],
        browser_specific_settings: {
            safari: { strict_min_version: readMinimum('safari') },
        },
    },
};

export default defineConfig({
    modules: ['@wxt-dev/module-react', '@wxt-dev/auto-icons'],
    autoIcons: { baseIconPath: 'assets/icon.svg', sizes: iconSizes },
    srcDir: 'src',
    imports: false,
    manifestVersion: 3,
    zip: { name: 'encore' },
    hooks: {
        // Only dev mode opens a browser, so a build doesn't fail on a browser path that is out of date.
        'config:resolved': (wxt) => {
            if (wxt.config.command !== 'serve') return;
            const webExt = wxt.config.webExt.config;
            // WXT loads the .env files before this hook, so a browser path in one of them counts.
            webExt.binaries = findBinaries();
            // A config change opens a new browser, so a fixed profile for each browser keeps the sign-in and storage.
            const profile = join(
                wxt.config.wxtDir,
                'profiles',
                wxt.config.browser
            );
            mkdirSync(profile, { recursive: true });
            if (wxt.config.browser === 'firefox')
                webExt.firefoxProfile = profile;
            else webExt.chromiumProfile = profile;
            webExt.keepProfileChanges = true;
            // Only the root dev script sets this, so the extension on its own opens no Storybook tab.
            if (process.env.OPEN_STORYBOOK) webExt.startUrls = [STORYBOOK_URL];
        },
    },
    webExt: {
        // Edge on Windows starts itself again and closes the debug pipe, unless this switch stops it.
        chromiumArgs: ['--edge-skip-compat-layer-relaunch'],
    },
    manifest: ({ browser, command }) => ({
        name,
        description,
        action: { default_icon: icons },
        host_permissions: HOST_PERMISSIONS,
        // A store build gets its ID from the store, so only dev mode gets a key.
        ...(command === 'serve' && CHROMIUM_BROWSERS.has(browser)
            ? { key: DEV_KEY }
            : {}),
        ...browserManifests[browser],
    }),
    vite: () => ({
        plugins: [tailwindcss()],
        build: { target: toBuildTarget(MINIMUMS) },
    }),
});
