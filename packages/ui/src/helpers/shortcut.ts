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

// The names of keys that a shortcut can't write as the character, and the key name of the browser for each.
const KEY_NAMES: Readonly<Record<string, string>> = {
    space: ' ',
    plus: '+',
    minus: '-',
};

// The browser keeps these for its tabs and windows, so a page never gets them.
const RESERVED = [
    'mod+n',
    'mod+shift+n',
    'mod+t',
    'mod+shift+t',
    'mod+w',
    'mod+shift+w',
    'mod+q',
    'ctrl+tab',
    'ctrl+shift+tab',
] as const;

/** A shortcut as the key and the modifiers of a keydown event. An empty key matches no event. */
export type ParsedShortcut = {
    key: string;
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    metaKey: boolean;
};

/** The parts of a keydown event that a shortcut compares. */
export type KeyPress = Pick<
    KeyboardEvent,
    'key' | 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'
>;

/** Reads a shortcut like `mod+shift+s`, where `mod` is ⌘ on Apple systems and Ctrl on others. */
export function parseShortcut(
    shortcut: string,
    isApple: boolean
): ParsedShortcut {
    const tokens = shortcut
        .toLowerCase()
        .split('+')
        .filter((token) => token !== '');
    const has = (token: string) => tokens.includes(token);
    const key =
        tokens.filter((token) => MODIFIERS[token] === undefined).at(-1) ?? '';
    return {
        key: KEY_NAMES[key] ?? key,
        ctrlKey: has('ctrl') || (!isApple && has('mod')),
        altKey: has('alt'),
        shiftKey: has('shift'),
        metaKey: isApple && has('mod'),
    };
}

/** Whether a keydown is the shortcut. */
export function matchesShortcut(
    press: KeyPress,
    shortcut: ParsedShortcut
): boolean {
    if (shortcut.key === '') return false;
    // A symbol like ? needs Shift on some layouts and not on others, so its character is enough.
    const isSymbol = /^[^\p{L}\p{N}\s]$/u.test(shortcut.key);
    const sameModifiers =
        press.ctrlKey === shortcut.ctrlKey &&
        press.altKey === shortcut.altKey &&
        press.metaKey === shortcut.metaKey &&
        (isSymbol || press.shiftKey === shortcut.shiftKey);
    if (!sameModifiers) return false;

    const pressed = press.key.toLowerCase();
    if (pressed === shortcut.key) return true;
    // A held modifier can change the character of a letter or a digit, so the physical key decides then.
    // Without one, the character is typed text, which belongs to the layout.
    const isAlphanumeric = (key: string) => /^[a-z0-9]$/.test(key);
    const isHeld =
        press.ctrlKey || press.altKey || press.shiftKey || press.metaKey;
    if (!isHeld || !isAlphanumeric(shortcut.key) || isAlphanumeric(pressed)) {
        return false;
    }
    return press.code === physicalKey(shortcut.key);
}

/** Whether the browser keeps the shortcut for itself, so a page never gets it. */
export function isReservedShortcut(
    shortcut: ParsedShortcut,
    isApple: boolean
): boolean {
    return RESERVED.map((reserved) => parseShortcut(reserved, isApple)).some(
        (reserved) =>
            reserved.key === shortcut.key &&
            reserved.ctrlKey === shortcut.ctrlKey &&
            reserved.altKey === shortcut.altKey &&
            reserved.shiftKey === shortcut.shiftKey &&
            reserved.metaKey === shortcut.metaKey
    );
}

// The KeyboardEvent code of a letter or a digit on a QWERTY layout, like KeyS or Digit1.
function physicalKey(key: string) {
    return /\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`;
}

/** Writes a shortcut like `mod+shift+s` as `⌘⇧S` on Apple systems and `Ctrl+Shift+S` on others. */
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
