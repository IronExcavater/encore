import type { ReactNode } from 'react';

import ActionRow, { type ActionRowProps } from './ActionRow';

export type ToggleRowProps = ActionRowProps & {
    /** Whether the row is on. The row shows `pressedLabel` and `pressedIcon` while it is on. */
    pressed: boolean;
    /** Called with the next state when a person chooses the row. */
    onPressedChange?: ((pressed: boolean) => void) | undefined;
    /** The label while the row is on, like "Unpin column" for a row that `children` names "Pin column". */
    pressedLabel: ReactNode;
    /** The icon while the row is on. Without it, the row keeps `icon`. */
    pressedIcon?: ReactNode;
};

/** An action that turns a state on and off, and names the action that it will do next. It closes the menu. */
export default function ToggleRow({
    pressed,
    onPressedChange,
    pressedLabel,
    pressedIcon,
    children,
    icon,
    onClick,
    ...props
}: ToggleRowProps) {
    return (
        <ActionRow
            {...props}
            icon={pressed ? (pressedIcon ?? icon) : icon}
            data-pressed={pressed || undefined}
            onClick={(event) => {
                onClick?.(event);
                onPressedChange?.(!pressed);
            }}
        >
            {pressed ? pressedLabel : children}
        </ActionRow>
    );
}
