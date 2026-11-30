import { describe, expect, it } from 'vitest';

import { formatShortcut, isApplePlatform } from './shortcut';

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
