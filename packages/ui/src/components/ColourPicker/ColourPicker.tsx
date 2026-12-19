import {
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type KeyboardEvent,
} from 'react';
import clsx from 'clsx';

import { formatHex, parseHex, type Hsva } from '../../helpers/colour';
import Button from '../Button/Button';
import Popover from '../Popover/Popover';
import Slider from '../Slider/Slider';
import TextField from '../TextField/TextField';
import ColourArea from './ColourArea';

// A default that can't be read gives this violet.
const FALLBACK: Hsva = { hue: 255, saturation: 0.64, brightness: 1, alpha: 1 };

export type ColourPickerProps = Omit<
    ComponentProps<'button'>,
    'value' | 'defaultValue' | 'onChange' | 'children' | 'type'
> & {
    /** What the colour is for, like `Lyrics colour`. The button's name adds the value to it. */
    label: string;
    /** The colour in hex, like `#7C5CFF`, for a picker that the parent controls. */
    value?: string | undefined;
    /** The colour in hex at first. */
    defaultValue?: string;
    /** Called with the new colour in hex, in upper case, with alpha digits when `alpha` is on. */
    onValueChange?: ((value: string) => void) | undefined;
    /** Adds an opacity slider, and the value gets two alpha digits, like `#7C5CFF80`. */
    alpha?: boolean;
};

/**
 * A swatch button that opens a picker: a saturation and brightness area, a hue slider, an optional opacity slider and
 * a hex field. Every part works with the keyboard.
 */
export default function ColourPicker({
    label,
    value,
    defaultValue = '#7C5CFF',
    onValueChange,
    alpha = false,
    className,
    style,
    ...props
}: ColourPickerProps) {
    const [colour, setColour] = useState(
        () => parseHex(value ?? defaultValue) ?? FALLBACK
    );
    const [draft, setDraft] = useState<string | null>(null);
    const hex = formatHex(colour, alpha);

    // A new value from the parent replaces the colour, and a grey keeps the hue that the picker had.
    const outside = value === undefined ? null : parseHex(value, colour.hue);
    if (outside && formatHex(outside, alpha) !== hex) setColour(outside);

    // A blur can set the colour in the middle of another event, so each change starts from the latest colour.
    const latest = useRef(colour);
    useLayoutEffect(() => {
        latest.current = colour;
    });

    const change = (next: Hsva) => {
        const previous = formatHex(latest.current, alpha);
        latest.current = next;
        setColour(next);
        const nextHex = formatHex(next, alpha);
        if (nextHex !== previous) onValueChange?.(nextHex);
    };

    const edit = (update: (current: Hsva) => Hsva) =>
        change(update(latest.current));

    // A hex that can't be read goes back to the colour.
    const commitDraft = () => {
        if (draft === null) return;
        setDraft(null);
        const parsed = parseHex(draft, colour.hue);
        if (parsed) change(alpha ? parsed : { ...parsed, alpha: 1 });
    };

    const commitOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== 'Enter') return;
        // An Enter that confirms an IME composition belongs to the composition.
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        commitDraft();
    };

    const trigger = (
        <Button
            {...props}
            className={clsx('colour-picker', className)}
            style={{ '--colour-value': hex, ...style }}
            icon={<span data-part="swatch" />}
            aria-label={`${label}, ${hex}`}
        >
            {hex}
        </Button>
    );

    return (
        <Popover
            trigger={trigger}
            aria-label={label}
            className="colour-picker-panel"
            style={{
                '--colour-value': hex,
                '--colour-solid': formatHex(colour, false),
                '--colour-hue': colour.hue,
            }}
        >
            <ColourArea colour={colour} onColourEdit={edit} />
            <Slider
                thumbLabels={['Hue']}
                min={0}
                max={360}
                value={Math.round(colour.hue)}
                onValueChange={(hue) =>
                    typeof hue === 'number' && change({ ...colour, hue })
                }
                formatValue={(hue) => `${hue} degrees`}
                data-channel="hue"
            />
            {alpha && (
                <Slider
                    thumbLabels={['Opacity']}
                    min={0}
                    max={100}
                    value={Math.round(colour.alpha * 100)}
                    onValueChange={(percent) =>
                        typeof percent === 'number' &&
                        change({ ...colour, alpha: percent / 100 })
                    }
                    formatValue={(percent) => `${percent}%`}
                    data-channel="alpha"
                />
            )}
            <TextField
                label="Hex"
                size="small"
                value={draft ?? hex}
                onChange={(event) => setDraft(event.target.value)}
                onBlur={commitDraft}
                onKeyDown={commitOnEnter}
                spellCheck={false}
                autoComplete="off"
            />
        </Popover>
    );
}
