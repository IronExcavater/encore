import tailwindcss from '@tailwindcss/vite';
import { join } from 'node:path';
import { defineConfig, type UserManifest } from 'wxt';

const name = 'Return Spotify Lyrics';
const description =
    'Your web companion for synced Spotify lyrics and controls.';

// Auto Icons writes each size from src/assets/icon.svg to icons/<size>.png.
const iconSizes = [16, 32, 48, 96, 128];
const icons = Object.fromEntries(
    iconSizes.map((size) => [size, `icons/${size}.png`])
);

const panel = 'panel.html';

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
            id: 'return-spotify-lyrics@extension',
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
    zip: { name: 'return-spotify-lyrics' },
    // A web-ext.config.ts file in apps/extension or the home folder can give a different path.
    webExt: {
        binaries: binaries[process.platform] ?? {},
        // Edge on Windows starts itself again and closes the debug pipe, unless this switch stops it.
        chromiumArgs: ['--edge-skip-compat-layer-relaunch'],
    },
    manifest: ({ browser }) => ({
        name,
        description,
        action: { default_icon: icons },
        ...browserManifests[browser],
    }),
    vite: () => ({
        plugins: [tailwindcss()],
    }),
});
