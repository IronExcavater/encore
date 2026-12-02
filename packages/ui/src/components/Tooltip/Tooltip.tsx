import type { CSSProperties, ReactElement, ReactNode, Ref } from 'react';
import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import clsx from 'clsx';
import { COLLISION_PADDING, type FloatingProps } from '../../helpers/floating';
import Text from '../Text/Text';

export type TooltipProps = Omit<
    BaseTooltip.Trigger.Props,
    'render' | 'children' | 'className' | 'style' | 'delay' | 'closeDelay'
> &
    FloatingProps & {
        /** The text that the tooltip shows. Without it, the tooltip shows the element's `aria-label`, so the two always match. */
        label?: ReactNode;
        /** The element that the tooltip wraps and belongs to, like an icon Button. */
        children: ReactElement<{ 'aria-label'?: string | undefined }>;
        /** How long a pointer rests on the trigger before the tooltip opens, in milliseconds. Without it, the TooltipProvider's delay applies. Focus opens it at once. */
        delay?: number | undefined;
        /** How long the tooltip stays after the pointer leaves, in milliseconds. Without it, the TooltipProvider's delay applies. */
        closeDelay?: number | undefined;
        /** Whether the tooltip is open, for a tooltip that the parent controls. */
        open?: boolean | undefined;
        /** Called when the tooltip opens or closes. */
        onOpenChange?: ((open: boolean) => void) | undefined;
        className?: string | undefined;
        style?: CSSProperties | undefined;
        /** Goes to the element, so a Popover or Menu that takes the tooltip as its trigger can open from it. */
        ref?: Ref<HTMLElement> | undefined;
    };

/**
 * A short hint that shows when a person points at or focuses the element that it wraps, on Base UI's `Tooltip`. A
 * tooltip only shows, so the element needs an accessible name that says the same thing. The other props go to the
 * element, so a Popover or Menu can take the tooltip as its trigger and open from the same element.
 */
export default function Tooltip({
    children,
    label = children.props['aria-label'],
    // The delays have no default here, so a TooltipProvider can set them for every tooltip inside it.
    delay,
    closeDelay,
    open,
    onOpenChange,
    side = 'top',
    align = 'center',
    gap = 8,
    showArrow = false,
    className,
    style,
    ...props
}: TooltipProps) {
    // A menu or popover that opens from the same element gives it aria-expanded, and the tooltip would cover it.
    const popupOpen =
        props['aria-expanded'] === true || props['aria-expanded'] === 'true';

    return (
        <BaseTooltip.Root
            open={open}
            onOpenChange={(next) => onOpenChange?.(next)}
            disabled={popupOpen}
        >
            <BaseTooltip.Trigger
                {...props}
                render={children}
                delay={delay}
                closeDelay={closeDelay}
            />
            <BaseTooltip.Portal>
                <BaseTooltip.Positioner
                    className="tooltip-positioner"
                    side={side}
                    align={align}
                    sideOffset={gap}
                    collisionPadding={COLLISION_PADDING}
                >
                    <BaseTooltip.Popup
                        className={clsx('tooltip', className)}
                        style={style}
                    >
                        {showArrow && <BaseTooltip.Arrow data-part="arrow" />}
                        <Text inline>{label}</Text>
                    </BaseTooltip.Popup>
                </BaseTooltip.Positioner>
            </BaseTooltip.Portal>
        </BaseTooltip.Root>
    );
}
