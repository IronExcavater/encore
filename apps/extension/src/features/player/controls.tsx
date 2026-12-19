import type { ReactNode } from 'react';

import { Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from '@encore/icons';

import { type Playback, REPEAT_MODES } from '@/shared/playback';

import type { Control } from './playbackCache';

/** Every control that a slot or the expanded row can show. */
export const CONTROL_IDS = ['previous', 'next', 'shuffle', 'repeat'] as const;

export type ControlId = (typeof CONTROL_IDS)[number];

// The slots read a list, so a person can choose them later with drag and drop.
export const PRIMARY_SLOTS: readonly ControlId[] = ['previous', 'next'];

/** How a control shows for a playback state, and what it sends. */
export type ControlView = {
    label: string;
    icon: ReactNode;
    /** Set for a control that stays on, like shuffle. */
    pressed?: boolean | undefined;
    control: Control;
};

function nextRepeat(playback: Playback): Control {
    const index = REPEAT_MODES.indexOf(playback.repeat);
    const state = REPEAT_MODES[(index + 1) % REPEAT_MODES.length] ?? 'off';
    return { type: 'repeat', state };
}

/** The label, icon, pressed state and control of one control for a playback state. */
export function describeControl(
    id: ControlId,
    playback: Playback
): ControlView {
    switch (id) {
        case 'previous':
            return {
                label: 'Previous',
                icon: <SkipBack />,
                control: { type: 'previous' },
            };
        case 'next':
            return {
                label: 'Next',
                icon: <SkipForward />,
                control: { type: 'next' },
            };
        case 'shuffle':
            return {
                label: 'Shuffle',
                icon: <Shuffle />,
                pressed: playback.shuffle,
                control: { type: 'shuffle', state: !playback.shuffle },
            };
        case 'repeat':
            return {
                label: playback.repeat === 'track' ? 'Repeat one' : 'Repeat',
                icon: playback.repeat === 'track' ? <Repeat1 /> : <Repeat />,
                pressed: playback.repeat !== 'off',
                control: nextRepeat(playback),
            };
    }
}
