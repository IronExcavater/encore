import tailwindcss from '@tailwindcss/vite';
import { join } from 'node:path';
import { defineConfig, type UserManifest } from 'wxt';

const name = 'Encore: Lyrics for Spotify';
const description =
    'Your web companion for synced Spotify lyrics and controls.';

// Auto Icons writes each size from src/assets/icon.svg to icons/<size>.png.
const iconSizes = [16, 32, 48, 96, 128];
const icons = Object.fromEntries(
    iconSizes.map((size) => [size, `icons/${size}.png`])
);

const panel = 'panel.html';

// Each pull request adds only the hosts it calls.
const HOST_PERMISSIONS = ['https://accounts.spotify.com/*'];

// Spotify allows only listed redirect URIs, and a Chromium dev build takes its ID, and so its redirect, from this public key.
const DEV_KEY =
    'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAolNRTz7xd923RanlkQqYbuwXm3MmWCqgD0WFBC3/StSGlPZKOpl6des8qzSPRBsYu88x0qIaUe6HTP2OVC0oApdyLCdEkfphoHKg+mdGTLhw3IYpKmg2oPzKQqmxoymmueYk2hqV1ugw4ST1Holm3UQzuJMGMkC6Ye3WGTcdLMv4nfY2KKvWQrRf1dbN9gJ15CTjnch+TGmSm1C3X05ZJqT8i0y9V0HusV5kcZxql9BsnLarFBfqcF7NnX67sVQiQ9In/h97gZBnuB1x6G4/zxnWMoD3w8qn4bmn6xJI6a22k6TqalEmNG0iQXPh1eVVX+mOuBGpKZk/+CDhQPU4QQIDAQAB';
const CHROMIUM_BROWSERS = new Set(['chrome', 'edge', 'opera']);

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

const firefox: UserManifest = {
    ...sidebar,
    browser_specific_settings: {
        gecko: {
            id: 'encore-lyrics@extension',
            strict_min_version: '142.0',
            data_collection_permissions: { required: ['none'] },
        },
    },
};

// Safari has no side panel, no sidebar and no identity API.
const safari: UserManifest = {
    permissions: ['storage'],
};

const browserManifests: Record<string, UserManifest> = {
    chrome: sidePanel,
    edge: sidePanel,
    firefox,
    opera: sidebar,
    safari,
};

// Dev mode finds Chrome and Firefox, but needs the default install path of Edge and Opera.
const binaries: Record<string, Record<string, string>> = {
    win32: {
        edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        opera: join(process.env.LOCALAPPDATA ?? '', 'Programs/Opera/opera.exe'),
    },
    darwin: {
        edge: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        opera: '/Applications/Opera.app/Contents/MacOS/Opera',
    },
    linux: {
        edge: '/usr/bin/microsoft-edge',
        opera: '/usr/bin/opera',
    },
};

export default defineConfig({
    modules: ['@wxt-dev/module-react', '@wxt-dev/auto-icons'],
    autoIcons: { baseIconPath: 'assets/icon.svg', sizes: iconSizes },
    srcDir: 'src',
    imports: false,
    manifestVersion: 3,
    zip: { name: 'encore' },
    // A web-ext.config.ts file in apps/extension or the home folder can give a different path.
    webExt: {
        binaries: binaries[process.platform] ?? {},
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
    }),
});
