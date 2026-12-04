import { describe, expect, it } from 'vitest';

import { formatHex, parseHex, type Hsva } from './colour';

const RED: Hsva = { hue: 0, saturation: 1, brightness: 1, alpha: 1 };

describe('parseHex', () => {
    it('reads six digits', () => expect(parseHex('#FF0000')).toEqual(RED));
    it('reads digits in lower case', () =>
        expect(parseHex('#ff0000')).toEqual(RED));
    it('reads a colour without a hash', () =>
        expect(parseHex('ff0000')).toEqual(RED));
    it('ignores spaces around the colour', () =>
        expect(parseHex('  #ff0000 ')).toEqual(RED));
    it('reads three digits as doubled digits', () =>
        expect(parseHex('#f00')).toEqual(RED));
    it('reads eight digits with an alpha', () =>
        expect(parseHex('#ff000080')?.alpha).toBeCloseTo(128 / 255));
    it('reads four digits with an alpha', () =>
        expect(parseHex('#f008')?.alpha).toBeCloseTo(0x88 / 255));
    it('gives an alpha of 1 without alpha digits', () =>
        expect(parseHex('#00ff00')?.alpha).toBe(1));
    it('finds the hue of green', () =>
        expect(parseHex('#00ff00')?.hue).toBe(120));
    it('finds the hue of blue', () =>
        expect(parseHex('#0000ff')?.hue).toBe(240));
    it('finds a hue between red and blue', () =>
        expect(parseHex('#ff00ff')?.hue).toBe(300));
    it('finds the saturation and brightness of a muted colour', () => {
        const colour = parseHex('#806040');
        expect(colour?.saturation).toBeCloseTo(0.5);
        expect(colour?.brightness).toBeCloseTo(128 / 255);
    });
    it('gives grey the hue that it gets', () =>
        expect(parseHex('#808080', 200)?.hue).toBe(200));
    it('gives black the hue that it gets and no saturation', () =>
        expect(parseHex('#000000', 200)).toEqual({
            hue: 200,
            saturation: 0,
            brightness: 0,
            alpha: 1,
        }));
    it.each(['', '#', '#ff', '#fffff', '#fffffff', '#gggggg', 'red'])(
        'gives null for "%s"',
        (hex) => expect(parseHex(hex)).toBeNull()
    );
});

describe('formatHex', () => {
    it('writes six digits in upper case', () =>
        expect(formatHex(RED, false)).toBe('#FF0000'));
    it('writes the alpha as two more digits', () =>
        expect(formatHex({ ...RED, alpha: 0.5 }, true)).toBe('#FF000080'));
    it('leaves out the alpha when it is off', () =>
        expect(formatHex({ ...RED, alpha: 0.5 }, false)).toBe('#FF0000'));
    it('writes white', () =>
        expect(
            formatHex(
                { hue: 90, saturation: 0, brightness: 1, alpha: 1 },
                false
            )
        ).toBe('#FFFFFF'));
    it('writes black whatever the hue and saturation', () =>
        expect(
            formatHex(
                { hue: 90, saturation: 1, brightness: 0, alpha: 1 },
                false
            )
        ).toBe('#000000'));
    it('writes a hue of 360 as red', () =>
        expect(formatHex({ ...RED, hue: 360 }, false)).toBe('#FF0000'));
    it.each(['#7C5CFF', '#1E1E1E', '#F0A875', '#30365E', '#00FF7F'])(
        'gives back %s after a read',
        (hex) => expect(formatHex(parseHex(hex) ?? RED, false)).toBe(hex)
    );
    it('gives back an alpha after a read', () =>
        expect(formatHex(parseHex('#7C5CFF33') ?? RED, true)).toBe(
            '#7C5CFF33'
        ));
});
