import {
    useRef,
    type CSSProperties,
    type ReactElement,
    type ReactNode,
} from 'react';
import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import clsx from 'clsx';

import { returnFocus } from '../../helpers/floating';
import DialogClose from './DialogClose';
import DialogDescription from './DialogDescription';
import DialogTitle from './DialogTitle';
import ScrollArea from '../ScrollArea/ScrollArea';

export type DialogProps = Omit<
    BaseDialog.Popup.Props,
    'className' | 'style' | 'children' | 'render' | 'ref'
> & {
    /** The element that opens the dialog, like a Button. Without it, the parent opens the dialog with `open`. */
    trigger?: ReactElement | undefined;
    /** What the dialog shows: a Dialog.Title, the content, and the buttons, like a Dialog.Close. */
    children?: ReactNode;
    /** Whether the dialog is open, for a dialog that the parent controls. */
    open?: boolean | undefined;
    /** Whether the dialog is open at first. */
    defaultOpen?: boolean;
    /** Called when the dialog opens or closes. */
    onOpenChange?: ((open: boolean) => void) | undefined;
    /** Asks for a choice before the work goes on, like a delete. A press outside doesn't close it, so a person chooses. */
    alert?: boolean;
    /** As large as its content in the middle of the surface, or the whole surface. */
    size?: 'auto' | 'full';
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

/**
 * A window over the page on Base UI's `Dialog`, or its `AlertDialog` with `alert`. Focus moves into it and stays there,
 * the page behind it doesn't take input, and Escape closes it. Every word and button in it comes from its children.
 */
function Dialog({
    trigger,
    children,
    open,
    defaultOpen = false,
    onOpenChange,
    alert = false,
    size = 'auto',
    className,
    ...props
}: DialogProps) {
    const triggerRef = useRef<HTMLButtonElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const rootProps = {
        open,
        defaultOpen,
        onOpenChange: (next: boolean) => onOpenChange?.(next),
    };
    // The alert parts differ only in the root and the trigger, so both kinds share the rest.
    const Base = alert ? BaseAlertDialog : BaseDialog;

    return (
        <Base.Root {...rootProps}>
            {trigger && <Base.Trigger ref={triggerRef} render={trigger} />}
            <BaseDialog.Portal>
                <BaseDialog.Backdrop className="dialog-backdrop" />
                <BaseDialog.Viewport
                    className="dialog-viewport"
                    data-size={size}
                >
                    {/* The popup scrolls in a ScrollArea, so a tall dialog has the library's bar. */}
                    <ScrollArea focusable={false} className="dialog-scroller">
                        <BaseDialog.Popup
                            // A dialog that code opens gives focus back where it was, as Base UI does.
                            finalFocus={
                                trigger && returnFocus(triggerRef, popupRef)
                            }
                            {...props}
                            ref={popupRef}
                            className={clsx('dialog', className)}
                            data-size={size}
                        >
                            {children}
                        </BaseDialog.Popup>
                    </ScrollArea>
                </BaseDialog.Viewport>
            </BaseDialog.Portal>
        </Base.Root>
    );
}

Dialog.Title = DialogTitle;
Dialog.Description = DialogDescription;
Dialog.Close = DialogClose;

export default Dialog;
