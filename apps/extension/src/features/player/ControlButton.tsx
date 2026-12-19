import clsx from 'clsx';

import Button from '@encore/ui/Button';
import Tooltip from '@encore/ui/Tooltip';

import type { Playback } from '@/shared/playback';

import { type ControlId, describeControl } from './controls';
import type { Control } from './playbackCache';

export type ControlButtonProps = {
    id: ControlId;
    playback: Playback;
    disabled: boolean;
    onSend: (control: Control) => void;
};

/** One playback control as an icon button. A control that is on shows in the accent colour with a dot under it. */
export default function ControlButton({
    id,
    playback,
    disabled,
    onSend,
}: ControlButtonProps) {
    const view = describeControl(id, playback);
    return (
        <Tooltip>
            <Button
                variant="tertiary"
                size="small"
                tone={view.pressed ? 'accent' : 'neutral'}
                icon={view.icon}
                aria-label={view.label}
                aria-pressed={view.pressed}
                disabled={disabled}
                onClick={() => onSend(view.control)}
                className={clsx(
                    // The bar is compact, so its controls are smaller than the small button.
                    '[--button-height:24px]',
                    view.pressed &&
                        "relative after:absolute after:bottom-0 after:left-1/2 after:size-1 after:-translate-x-1/2 after:rounded-full after:bg-accent after:content-['']"
                )}
            />
        </Tooltip>
    );
}
