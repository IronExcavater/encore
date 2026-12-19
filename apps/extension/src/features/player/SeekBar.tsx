import { useEffect, useState } from 'react';

import Slider from '@encore/ui/Slider';
import Text from '@encore/ui/Text';

import type { Playback } from '@/shared/playback';

import { formatTime, predictProgress } from './progress';

// Four steps a second keep the seconds on time without a render for each frame.
const TICK_MS = 250;

export type SeekBarProps = {
    playback: Playback;
    onSeek: (positionMs: number) => void;
    disabled: boolean;
};

/** The progress of the item, which moves between polls and seeks when a person moves it. */
export default function SeekBar({ playback, onSeek, disabled }: SeekBarProps) {
    const [now, setNow] = useState(() => Date.now());
    // While a person drags, the bar shows their value and not the prediction.
    const [dragValue, setDragValue] = useState<number | null>(null);

    useEffect(() => {
        if (!playback.isPlaying) return;
        const timer = setInterval(() => setNow(Date.now()), TICK_MS);
        return () => clearInterval(timer);
    }, [playback.isPlaying]);

    const durationMs = playback.item?.durationMs ?? 0;
    // A new poll can be newer than the last tick, and the bar must not step back to the tick.
    const predicted = predictProgress(playback, Math.max(now, playback.readAt));
    const value = dragValue ?? predicted;

    return (
        <div className="flex items-center gap-2 text-small text-subdued">
            <Text>{formatTime(value)}</Text>
            <Slider
                thumbLabels={['Seek']}
                min={0}
                max={durationMs}
                step={1000}
                value={value}
                disabled={disabled}
                formatValue={(ms) =>
                    `${formatTime(ms)} of ${formatTime(durationMs)}`
                }
                onValueChange={(next) => {
                    if (typeof next === 'number') setDragValue(next);
                }}
                onValueCommitted={(next) => {
                    setDragValue(null);
                    if (typeof next === 'number') onSeek(next);
                }}
                size="small"
                className="flex-1"
            />
            <Text>{formatTime(durationMs)}</Text>
        </div>
    );
}
