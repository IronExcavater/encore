import clsx from 'clsx';

import { Pause, Play } from '@encore/icons';

export type CoverButtonProps = {
    imageUrl: string | null;
    isPlaying: boolean;
    disabled: boolean;
    onToggle: () => void;
};

/** The cover, which plays and pauses. Its icon shows while the bar has the pointer or focus, and always while paused. */
export default function CoverButton({
    imageUrl,
    isPlaying,
    disabled,
    onToggle,
}: CoverButtonProps) {
    return (
        <button
            type="button"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            disabled={disabled}
            onClick={onToggle}
            className="relative size-12 shrink-0 overflow-hidden rounded-small bg-raised disabled:cursor-not-allowed"
        >
            {imageUrl && (
                <img
                    src={imageUrl}
                    alt=""
                    draggable={false}
                    className="size-full object-cover"
                />
            )}
            <span
                aria-hidden
                className={clsx(
                    'absolute inset-0 grid place-items-center bg-shade-strong transition-opacity duration-default',
                    isPlaying
                        ? 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100'
                        : 'opacity-100'
                )}
            >
                {isPlaying ? <Pause /> : <Play />}
            </span>
        </button>
    );
}
