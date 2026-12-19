import { useState } from 'react';

import { Volume, Volume1, Volume2, VolumeX } from '@encore/icons';
import Button from '@encore/ui/Button';
import Slider from '@encore/ui/Slider';
import Tooltip from '@encore/ui/Tooltip';

import type { PlaybackDevice } from '@/shared/playback';

import type { Control } from './playbackCache';

// Spotify has no mute, so an unmute with no earlier level goes to half.
const DEFAULT_LEVEL = 50;

function findIcon(level: number) {
    if (level === 0) return <VolumeX />;
    if (level < 33) return <Volume />;
    if (level < 66) return <Volume1 />;
    return <Volume2 />;
}

export type VolumeControlProps = {
    device: PlaybackDevice | null;
    disabled: boolean;
    onSend: (control: Control) => void;
};

/** A mute button whose icon follows the level, with a slider that shows over the seek bar on hover or focus. */
export default function VolumeControl({
    device,
    disabled,
    onSend,
}: VolumeControlProps) {
    // While a person drags, the slider shows their value and not the device's.
    const [dragValue, setDragValue] = useState<number | null>(null);
    const [lastLevel, setLastLevel] = useState(DEFAULT_LEVEL);
    const level = dragValue ?? device?.volumePercent ?? 0;
    const isLocked =
        disabled || !device?.supportsVolume || device.volumePercent === null;

    const toggleMute = () => {
        if (level === 0) {
            onSend({ type: 'volume', percent: lastLevel });
            return;
        }
        setLastLevel(level);
        onSend({ type: 'volume', percent: 0 });
    };

    return (
        <div className="group/volume relative flex shrink-0">
            <Tooltip>
                <Button
                    variant="tertiary"
                    size="small"
                    icon={findIcon(level)}
                    aria-label="Mute"
                    aria-pressed={level === 0}
                    disabled={isLocked}
                    onClick={toggleMute}
                    className="[--button-height:24px]"
                />
            </Tooltip>
            {!isLocked && (
                <div className="pointer-events-none absolute top-1/2 left-full z-10 -translate-y-1/2 pl-1 opacity-0 transition-opacity duration-default group-focus-within/volume:pointer-events-auto group-focus-within/volume:opacity-100 group-hover/volume:pointer-events-auto group-hover/volume:opacity-100">
                    <div className="w-28 rounded-full glass px-3 py-1.5">
                        <Slider
                            thumbLabels={['Volume']}
                            min={0}
                            max={100}
                            value={level}
                            size="small"
                            formatValue={(value) => `${value}%`}
                            onValueChange={(value) => {
                                if (typeof value === 'number')
                                    setDragValue(value);
                            }}
                            onValueCommitted={(value) => {
                                setDragValue(null);
                                if (typeof value !== 'number') return;
                                if (value > 0) setLastLevel(value);
                                onSend({ type: 'volume', percent: value });
                            }}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
