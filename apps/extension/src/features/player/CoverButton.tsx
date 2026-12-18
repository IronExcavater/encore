import { Pause, Play } from '@encore/icons';

export type CoverButtonProps = {
    imageUrl: string | null;
    isPlaying: boolean;
    disabled: boolean;
    onToggle: () => void;
};

/** The cover, which plays and pauses. Its icon shows while the bar has the pointer or keyboard focus. */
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
            {/* Keyboard focus shows the icon, but a click doesn't, so the icon never stays after the pointer leaves. */}
            <span
                aria-hidden
                className="absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-default group-hover:opacity-100 group-has-[:focus-visible]:opacity-100"
            >
                <span className="grid size-7 place-items-center rounded-full glass [&>svg]:size-4">
                    {isPlaying ? <Pause /> : <Play />}
                </span>
            </span>
        </button>
    );
}
