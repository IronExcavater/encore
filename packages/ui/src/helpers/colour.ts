/** A colour as a person picks it: hue in degrees from 0 to 360, and the others from 0 to 1. */
export type Hsva = {
    hue: number;
    saturation: number;
    brightness: number;
    alpha: number;
};

type Rgba = readonly [red: number, green: number, blue: number, alpha: number];

const HEX = /^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;

/**
 * Reads a hex colour with 3, 4, 6 or 8 digits, with or without `#`, or gives `null`. A grey, white or black has no
 * hue, so it takes `hue`, and a slider keeps its place when the colour passes through grey.
 */
export function parseHex(hex: string, hue = 0): Hsva | null {
    const digits = HEX.exec(hex.trim())?.[1];
    if (digits === undefined) return null;
    // A short colour doubles each digit, so #f80 is #ff8800.
    const full =
        digits.length <= 4
            ? [...digits].map((digit) => digit + digit).join('')
            : digits;
    const [red = 0, green = 0, blue = 0, alpha = 255] = (
        full.match(/../g) ?? []
    ).map((pair) => parseInt(pair, 16));
    return toHsva([red / 255, green / 255, blue / 255, alpha / 255], hue);
}

/** Writes a colour as hex in upper case, like `#7C5CFF`, with two more digits for its alpha when `withAlpha` is on. */
export function formatHex(colour: Hsva, withAlpha: boolean): string {
    const [red, green, blue, alpha] = toRgba(colour);
    const channels = withAlpha ? [red, green, blue, alpha] : [red, green, blue];
    const pairs = channels.map((channel) =>
        Math.round(channel * 255)
            .toString(16)
            .padStart(2, '0')
    );
    return `#${pairs.join('').toUpperCase()}`;
}

function toHsva([red, green, blue, alpha]: Rgba, hue: number): Hsva {
    const brightness = Math.max(red, green, blue);
    const range = brightness - Math.min(red, green, blue);
    const saturation = brightness === 0 ? 0 : range / brightness;
    return {
        hue: range === 0 ? hue : findHue(red, green, blue, brightness, range),
        saturation,
        brightness,
        alpha,
    };
}

function findHue(
    red: number,
    green: number,
    blue: number,
    brightness: number,
    range: number
): number {
    const sector =
        brightness === red
            ? (green - blue) / range
            : brightness === green
              ? 2 + (blue - red) / range
              : 4 + (red - green) / range;
    return (sector * 60 + 360) % 360;
}

// The standard HSV to RGB formula: each channel is the brightness less a part of the saturation.
function toRgba({ hue, saturation, brightness, alpha }: Hsva): Rgba {
    const channel = (offset: number) => {
        const position = (offset + hue / 60) % 6;
        const ramp = Math.max(0, Math.min(position, 4 - position, 1));
        return brightness - brightness * saturation * ramp;
    };
    return [channel(5), channel(3), channel(1), alpha];
}
