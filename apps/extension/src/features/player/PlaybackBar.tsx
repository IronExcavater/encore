import { useState } from 'react';

import { ChevronDown, ChevronUp } from '@encore/icons';
import Marquee from '@encore/ui/Marquee';
import Notice from '@encore/ui/Notice';
import Text from '@encore/ui/Text';
import Tooltip from '@encore/ui/Tooltip';

import usePermission from '@/features/auth/usePermission';
import { AppError } from '@/shared/AppError';
import { describeError } from '@/shared/describeError';

import ControlButton from './ControlButton';
import { CONTROL_IDS, PRIMARY_SLOTS } from './controls';
import CoverButton from './CoverButton';
import SeekBar from './SeekBar';
import usePlayback from './usePlayback';
import usePlayerControl from './usePlayerControl';
import VolumeControl from './VolumeControl';

// The expanded row shows every control that no slot shows.
const EXTRA_CONTROLS = CONTROL_IDS.filter((id) => !PRIMARY_SLOTS.includes(id));

/** What plays on the person's Spotify, with controls for a Premium account. It is absent while nothing plays. */
export default function PlaybackBar() {
    const canRead = usePermission('user-read-playback-state');
    const canControl = usePermission('user-modify-playback-state');
    const playback = usePlayback(canRead);
    const control = usePlayerControl();
    const [isExpanded, setExpanded] = useState(false);

    const state = playback.data;
    const item = state?.item;
    const error = playback.error
        ? describeError(AppError.from(playback.error))
        : null;
    const notice = error && (
        <Notice tone="negative" detail={error.detail}>
            {error.title}
        </Notice>
    );
    if (!canRead) return null;
    if (!state || !item) {
        if (!notice) return null;
        return (
            <section
                aria-label="Playback"
                className="shrink-0 border-t border-faint p-3"
            >
                {notice}
            </section>
        );
    }

    const isLocked = !canControl || control.isPremiumMissing;

    return (
        // The popup takes its content's size, so the bar's long text must not widen the popup.
        <section
            aria-label="Playback"
            className="group relative shrink-0 overflow-hidden border-t border-faint contain-inline-size"
        >
            {item.imageUrl && (
                <img
                    src={item.imageUrl}
                    alt=""
                    draggable={false}
                    className="absolute inset-0 size-full scale-125 object-cover blur-lg"
                />
            )}
            {/* The shade keeps the text readable over any cover. */}
            <div className="absolute inset-0 bg-shade-strong" />

            <div className="relative flex flex-col gap-1 p-2">
                {/* A failed poll keeps the last state, so the notice says why it may be old. */}
                {notice}
                <div className="flex items-center gap-2">
                    <CoverButton
                        imageUrl={item.imageUrl}
                        isPlaying={state.isPlaying}
                        disabled={isLocked}
                        onToggle={() =>
                            control.send({
                                type: state.isPlaying ? 'pause' : 'play',
                            })
                        }
                    />
                    <div className="min-w-0 flex-1">
                        <Marquee motion="bounce">
                            <Text className="text-large">{item.name}</Text>
                        </Marquee>
                        <div className="flex items-center gap-1">
                            <Marquee motion="bounce" className="flex-1">
                                <Text className="text-medium text-subdued">
                                    {item.artists.join(', ')}
                                </Text>
                            </Marquee>
                            {PRIMARY_SLOTS.map((id) => (
                                <ControlButton
                                    key={id}
                                    id={id}
                                    playback={state}
                                    disabled={isLocked}
                                    onSend={control.send}
                                />
                            ))}
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-1">
                    <VolumeControl
                        device={state.device}
                        disabled={isLocked}
                        onSend={control.send}
                    />
                    <div className="min-w-0 flex-1">
                        <SeekBar
                            playback={state}
                            disabled={isLocked}
                            onSeek={(positionMs) =>
                                control.send({ type: 'seek', positionMs })
                            }
                        />
                    </div>
                </div>
                {isExpanded && (
                    <div className="flex justify-end gap-1 border-t border-faint pt-1">
                        {EXTRA_CONTROLS.map((id) => (
                            <ControlButton
                                key={id}
                                id={id}
                                playback={state}
                                disabled={isLocked}
                                onSend={control.send}
                            />
                        ))}
                    </div>
                )}
            </div>
            {/* The tab sits in the bottom padding, and over the popup's resize handle, so it adds no height. */}
            <Tooltip>
                <button
                    type="button"
                    aria-label="More controls"
                    aria-expanded={isExpanded}
                    onClick={() => setExpanded(!isExpanded)}
                    className="absolute bottom-0 left-1/2 z-20 flex h-2.5 w-20 -translate-x-1/2 items-center justify-center rounded-t-small border border-b-0 border-faint text-subdued transition-colors duration-fast hover:border-default hover:text-default [&>svg]:size-3"
                >
                    {isExpanded ? <ChevronUp /> : <ChevronDown />}
                </button>
            </Tooltip>
        </section>
    );
}
