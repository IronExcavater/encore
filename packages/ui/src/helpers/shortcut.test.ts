import { describe, expect, it } from 'vitest';

import {
    formatShortcut,
    isApplePlatform,
    isReservedShortcut,
    matchesShortcut,
    parseShortcut,
} from './shortcut';

describe('formatShortcut', () => {
    it('shows mod as the command key on Apple systems', () =>
        expect(formatShortcut('mod+s', true)).toBe('⌘S'));
    it('shows mod as Ctrl on other systems', () =>
        expect(formatShortcut('mod+s', false)).toBe('Ctrl+S'));
    it('puts Apple modifiers in the order control, option, shift, command', () =>
        expect(formatShortcut('mod+shift+alt+ctrl+k', true)).toBe('⌃⌥⇧⌘K'));
    it('joins other modifiers with plus signs in the order Ctrl, Alt, Shift', () =>
        expect(formatShortcut('shift+mod+alt+k', false)).toBe(
            'Ctrl+Alt+Shift+K'
        ));
    it('shows Ctrl once when a shortcut has mod and ctrl on other systems', () =>
        expect(formatShortcut('mod+ctrl+k', false)).toBe('Ctrl+K'));
    it('reads tokens in any case', () =>
        expect(formatShortcut('Mod+Shift+S', false)).toBe('Ctrl+Shift+S'));
    it('shows named keys as symbols on Apple systems', () =>
        expect(formatShortcut('mod+backspace', true)).toBe('⌘⌫'));
    it('shows named keys as words on other systems', () =>
        expect(formatShortcut('mod+backspace', false)).toBe('Ctrl+Backspace'));
    it('shows arrows as arrows on every system', () => {
        expect(formatShortcut('alt+arrowup', true)).toBe('⌥↑');
        expect(formatShortcut('alt+arrowup', false)).toBe('Alt+↑');
    });
    it('shows the plus key as a plus sign', () =>
        expect(formatShortcut('mod+plus', false)).toBe('Ctrl++'));
    it('shows the minus key as a minus sign on Apple systems', () =>
        expect(formatShortcut('mod+minus', true)).toBe('⌘−'));
    it('shows a function key in upper case', () =>
        expect(formatShortcut('f5', false)).toBe('F5'));
    it('keeps an unknown key as written with its first letter in upper case', () =>
        expect(formatShortcut('mod+home', false)).toBe('Ctrl+Home'));
    it('shows a modifier alone', () =>
        expect(formatShortcut('shift', true)).toBe('⇧'));
    it('gives empty text for an empty shortcut', () =>
        expect(formatShortcut('', false)).toBe(''));
});

describe('isApplePlatform', () => {
    it.each(['macOS', 'MacIntel', 'iPhone', 'iPad'])(
        'finds an Apple system in %s',
        (platform) => expect(isApplePlatform(platform)).toBe(true)
    );
    it.each(['Win32', 'Windows', 'Linux x86_64', 'Android', ''])(
        'finds no Apple system in "%s"',
        (platform) => expect(isApplePlatform(platform)).toBe(false)
    );
});

// A keydown with no modifiers, as the browser reports it.
const press = (
    key: string,
    code: string,
    held: Partial<KeyboardEvent> = {}
) => ({
    key,
    code,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ...held,
});

describe('parseShortcut', () => {
    it('reads mod as the command key on Apple systems', () =>
        expect(parseShortcut('mod+s', true)).toEqual({
            key: 's',
            ctrlKey: false,
            altKey: false,
            shiftKey: false,
            metaKey: true,
        }));
    it('reads mod as Ctrl on other systems', () =>
        expect(parseShortcut('mod+s', false)).toMatchObject({
            ctrlKey: true,
            metaKey: false,
        }));
    it('reads tokens in any case', () =>
        expect(parseShortcut('Shift+Alt+K', false)).toMatchObject({
            key: 'k',
            altKey: true,
            shiftKey: true,
        }));
    it('reads named keys as the key names of the browser', () => {
        expect(parseShortcut('mod+plus', false).key).toBe('+');
        expect(parseShortcut('mod+minus', false).key).toBe('-');
        expect(parseShortcut('space', false).key).toBe(' ');
    });
    it('gives no key for a modifier alone', () =>
        expect(parseShortcut('shift', false).key).toBe(''));
});

describe('matchesShortcut', () => {
    const save = parseShortcut('mod+s', false);

    it('matches the key with its modifiers', () =>
        expect(
            matchesShortcut(press('s', 'KeyS', { ctrlKey: true }), save)
        ).toBe(true));
    it('matches a key that Caps Lock writes in upper case', () =>
        expect(
            matchesShortcut(press('S', 'KeyS', { ctrlKey: true }), save)
        ).toBe(true));
    it('ignores the key without its modifier', () =>
        expect(matchesShortcut(press('s', 'KeyS'), save)).toBe(false));
    it('ignores the key with an extra modifier', () =>
        expect(
            matchesShortcut(
                press('s', 'KeyS', { ctrlKey: true, shiftKey: true }),
                save
            )
        ).toBe(false));
    it('matches a letter that Option changes on Apple systems by its physical key', () =>
        expect(
            matchesShortcut(
                press('ß', 'KeyS', { altKey: true }),
                parseShortcut('alt+s', true)
            )
        ).toBe(true));
    it('matches a digit that Shift changes by its physical key', () =>
        expect(
            matchesShortcut(
                press('!', 'Digit1', { shiftKey: true }),
                parseShortcut('shift+1', false)
            )
        ).toBe(true));
    it('matches a letter of another layout by its character, not its physical key', () =>
        expect(
            matchesShortcut(press('q', 'KeyA', { ctrlKey: true }), save)
        ).toBe(false));
    it('matches a letter of a layout with no Latin letters by its physical key while a modifier is held', () =>
        expect(
            matchesShortcut(press('ы', 'KeyS', { ctrlKey: true }), save)
        ).toBe(true));
    it('ignores a character that a layout types on the physical key of a letter', () =>
        expect(
            matchesShortcut(press('ы', 'KeyS'), parseShortcut('s', false))
        ).toBe(false));
    it('ignores a symbol that a layout types on the physical key of a digit', () =>
        expect(
            matchesShortcut(press('&', 'Digit1'), parseShortcut('1', false))
        ).toBe(false));
    it('matches a symbol that needs Shift without shift in the shortcut', () =>
        expect(
            matchesShortcut(
                press('?', 'Slash', { shiftKey: true }),
                parseShortcut('?', false)
            )
        ).toBe(true));
    it('matches an underscore that needs Shift without shift in the shortcut', () =>
        expect(
            matchesShortcut(
                press('_', 'Minus', { shiftKey: true }),
                parseShortcut('_', false)
            )
        ).toBe(true));
    it('matches a named key', () =>
        expect(
            matchesShortcut(
                press('Escape', 'Escape'),
                parseShortcut('escape', false)
            )
        ).toBe(true));
    it('never matches a modifier alone', () =>
        expect(
            matchesShortcut(
                press('Shift', 'ShiftLeft', { shiftKey: true }),
                parseShortcut('shift', false)
            )
        ).toBe(false));
});

describe('isReservedShortcut', () => {
    it.each(['mod+t', 'mod+w', 'mod+n', 'mod+shift+n', 'ctrl+tab'])(
        'finds that the browser keeps %s',
        (shortcut) =>
            expect(
                isReservedShortcut(parseShortcut(shortcut, true), true)
            ).toBe(true)
    );
    it('finds a reserved shortcut written with ctrl on other systems', () =>
        expect(isReservedShortcut(parseShortcut('ctrl+t', false), false)).toBe(
            true
        ));
    it.each(['mod+s', 'mod+k', 'alt+t', '/'])(
        'lets a page have %s',
        (shortcut) =>
            expect(
                isReservedShortcut(parseShortcut(shortcut, false), false)
            ).toBe(false)
    );
});
