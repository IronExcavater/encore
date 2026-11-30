type Notation = readonly [apple: string, other: string];

// Apple's order is control, option, shift, command, and the others are Ctrl, Alt, Shift.
const MODIFIERS: Readonly<Record<string, Notation>> = {
    ctrl: ['⌃', 'Ctrl'],
    alt: ['⌥', 'Alt'],
    shift: ['⇧', 'Shift'],
    mod: ['⌘', 'Ctrl'],
};

const KEYS: Readonly<Record<string, Notation>> = {
    enter: ['↩', 'Enter'],
    escape: ['⎋', 'Esc'],
    backspace: ['⌫', 'Backspace'],
    delete: ['⌦', 'Delete'],
    tab: ['⇥', 'Tab'],
    space: ['Space', 'Space'],
    arrowup: ['↑', '↑'],
    arrowdown: ['↓', '↓'],
    arrowleft: ['←', '←'],
    arrowright: ['→', '→'],
    plus: ['+', '+'],
    minus: ['−', '-'],
};

/**
 * Writes a shortcut like `mod+shift+s` as `⌘⇧S` on Apple systems and `Ctrl+Shift+S` on others.
 * IRO-25 adds parsing and matching next to it.
 */
export function formatShortcut(shortcut: string, isApple: boolean): string {
    const column = isApple ? 0 : 1;
    const tokens = shortcut.split('+').filter((token) => token !== '');
    // Other systems show mod as Ctrl, so mod and ctrl together show Ctrl once.
    const held = new Set(
        tokens
            .map((token) => token.toLowerCase())
            .map((token) => (!isApple && token === 'mod' ? 'ctrl' : token))
    );
    const modifiers = Object.entries(MODIFIERS)
        .filter(([name]) => held.has(name))
        .map(([, notation]) => notation[column]);
    const keys = tokens
        .filter((token) => MODIFIERS[token.toLowerCase()] === undefined)
        .map(
            (token) =>
                KEYS[token.toLowerCase()]?.[column] ??
                token.charAt(0).toUpperCase() + token.slice(1)
        );
    return [...modifiers, ...keys].join(isApple ? '' : '+');
}

/** Whether a platform name, like `macOS` or `Win32`, is an Apple system, where shortcuts use ⌘. */
export function isApplePlatform(platform: string): boolean {
    return /mac|iphone|ipad/i.test(platform);
}

/** The name of the operating system, from `navigator.userAgentData` where it exists and `navigator.platform` if not. */
export function readPlatform(): string {
    const data: unknown = Reflect.get(navigator, 'userAgentData');
    const platform: unknown =
        typeof data === 'object' && data !== null
            ? Reflect.get(data, 'platform')
            : undefined;
    return typeof platform === 'string' && platform !== ''
        ? platform
        : navigator.platform;
}
