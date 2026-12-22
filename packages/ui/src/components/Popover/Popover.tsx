import {
    useRef,
    type CSSProperties,
    type ReactElement,
    type ReactNode,
} from 'react';
import { Popover as BasePopover } from '@base-ui/react/popover';
import clsx from 'clsx';
import {
    COLLISION_PADDING,
    POSITION_METHOD,
    returnFocus,
    type FloatingProps,
} from '../../helpers/floating';
import useSteadyAnchor from '../../hooks/useSteadyAnchor';
import PopoverTitle from './PopoverTitle';
import ScrollArea from '../ScrollArea/ScrollArea';

export type PopoverProps = Omit<
    BasePopover.Popup.Props,
    'className' | 'style' | 'children' | 'render' | 'ref'
> &
    FloatingProps & {
        /** The element that opens the popover, like a Button. */
        trigger: ReactElement;
        /** What the popover shows. A Popover.Title names it, or else give the popover an `aria-label`. */
        children?: ReactNode;
        /** What the popover sits at, like a range of chosen text, when that isn't its trigger. */
        anchor?: BasePopover.Positioner.Props['anchor'];
        /** Whether the popover is open, for a popover that the parent controls. */
        open?: boolean | undefined;
        /** Whether the popover is open at first. */
        defaultOpen?: boolean;
        /** Called when the popover opens or closes. */
        onOpenChange?: ((open: boolean) => void) | undefined;
        className?: string | undefined;
        style?: CSSProperties | undefined;
    };

/**
 * A floating panel that its trigger opens, on Base UI's `Popover`. Focus moves into it, Escape and a click outside
 * close it, and focus goes back to the trigger.
 */
function Popover({
    trigger,
    children,
    anchor,
    open,
    defaultOpen = false,
    onOpenChange,
    side = 'bottom',
    align = 'center',
    gap = 8,
    showArrow = false,
    steadyAnchor = true,
    className,
    ...props
}: PopoverProps) {
    const triggerRef = useRef<HTMLButtonElement>(null);
    const {
        anchor: steady,
        changeOpen,
        forget,
    } = useSteadyAnchor(triggerRef, steadyAnchor);
    const popupRef = useRef<HTMLDivElement>(null);

    return (
        <BasePopover.Root
            open={open}
            defaultOpen={defaultOpen}
            onOpenChange={(next) => {
                // A closing popup keeps its place, so a trigger that moves doesn't make it jump as it fades.
                changeOpen(next);
                onOpenChange?.(next);
            }}
            onOpenChangeComplete={(next) => {
                if (!next) forget();
            }}
        >
            <BasePopover.Trigger ref={triggerRef} render={trigger} />
            <BasePopover.Portal>
                <BasePopover.Positioner
                    positionMethod={POSITION_METHOD}
                    className="popover-positioner"
                    anchor={anchor ?? steady}
                    side={side}
                    align={align}
                    sideOffset={gap}
                    collisionPadding={COLLISION_PADDING}
                >
                    <BasePopover.Popup
                        finalFocus={returnFocus(triggerRef, popupRef)}
                        {...props}
                        ref={popupRef}
                        className={clsx('popover', className)}
                    >
                        {showArrow && <BasePopover.Arrow data-part="arrow" />}
                        {/* The content scrolls in its own box, so the box doesn't clip the arrow. */}
                        <ScrollArea data-part="content">{children}</ScrollArea>
                    </BasePopover.Popup>
                </BasePopover.Positioner>
            </BasePopover.Portal>
        </BasePopover.Root>
    );
}

Popover.Title = PopoverTitle;

export default Popover;
