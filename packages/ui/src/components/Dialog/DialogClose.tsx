import type { ReactElement } from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';

export type DialogCloseProps = Omit<
    BaseDialog.Close.Props,
    'render' | 'children'
> & {
    /** The element that closes the Dialog, like a Button. Its own `onClick` still runs, like the delete of a Delete button. */
    children: ReactElement;
};

/** Wraps a button in a Dialog so that a press on it closes the dialog. */
export default function DialogClose({ children, ...props }: DialogCloseProps) {
    return <BaseDialog.Close {...props} render={children} />;
}
