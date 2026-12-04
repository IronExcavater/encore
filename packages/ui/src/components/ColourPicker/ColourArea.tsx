import type { KeyboardEvent, PointerEvent } from 'react';

import type { Hsva } from '../../helpers/colour';

const STEP = 0.01;
const LARGE_STEP = 0.1;

// Each key moves the thumb across for saturation or up for brightness.
const KEY_MOVES: Readonly<
    Record<string, readonly [across: number, up: number]>
> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, 1],
    ArrowDown: [0, -1],
};

type ColourAreaProps = {
    colour: Hsva;
    /** Changes the latest colour, which a blur in the same event can have set after this render. */
    onColourEdit: (update: (current: Hsva) => Hsva) => void;
};

/** The square where a person picks saturation across and brightness up, with a pointer or the arrow keys. */
export default function ColourArea({ colour, onColourEdit }: ColourAreaProps) {
    const saturation = Math.round(colour.saturation * 100);
    const brightness = Math.round(colour.brightness * 100);

    const moveTo = (event: PointerEvent<HTMLDivElement>) => {
        const box = event.currentTarget.getBoundingClientRect();
        const across = clamp((event.clientX - box.left) / box.width);
        const up = clamp(1 - (event.clientY - box.top) / box.height);
        onColourEdit((current) => ({
            ...current,
            saturation: across,
            brightness: up,
        }));
    };

    const startDrag = (event: PointerEvent<HTMLDivElement>) => {
        if (event.button !== 0) return;
        // The thumb keeps focus, so the arrow keys work after a click.
        event.preventDefault();
        event.currentTarget
            .querySelector<HTMLElement>('[role=slider]')
            ?.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        moveTo(event);
    };

    const drag = (event: PointerEvent<HTMLDivElement>) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            moveTo(event);
        }
    };

    const moveByKey = (event: KeyboardEvent<HTMLDivElement>) => {
        const move = findKeyMove(event.key);
        if (!move) return;
        event.preventDefault();
        const size = event.shiftKey ? LARGE_STEP : STEP;
        onColourEdit((current) => ({
            ...current,
            saturation: clamp(current.saturation + move[0] * size),
            brightness: clamp(current.brightness + move[1] * size),
        }));
    };

    return (
        <div
            data-part="area"
            onPointerDown={startDrag}
            onPointerMove={drag}
            style={{
                '--colour-hue': colour.hue,
                '--colour-across': colour.saturation,
                '--colour-up': colour.brightness,
            }}
        >
            <div
                role="slider"
                tabIndex={0}
                aria-label="Saturation and brightness"
                aria-roledescription="2D slider"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={saturation}
                aria-valuetext={`Saturation ${saturation}%, brightness ${brightness}%`}
                data-part="area-thumb"
                onKeyDown={moveByKey}
            />
        </div>
    );
}

// Page Up and Page Down move brightness by a large step, as on a vertical slider.
function findKeyMove(key: string): readonly [number, number] | undefined {
    if (key === 'PageUp') return [0, LARGE_STEP / STEP];
    if (key === 'PageDown') return [0, -LARGE_STEP / STEP];
    return KEY_MOVES[key];
}

function clamp(value: number) {
    return Math.min(1, Math.max(0, value));
}
