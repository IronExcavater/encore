import type { ToastOptions } from '@encore/ui/ToastProvider';

/** A toast that a feature asks the app to show once in a browser session, like a request for new permissions. */
export type SessionToast = ToastOptions & {
    id: string;
    /** The state that the toast is about. A new key shows the toast again in the same session. */
    key: string;
};

/** The toasts that this session hasn't shown with their current key. */
export function findUnshown(
    toasts: readonly (SessionToast | null)[],
    shown: Readonly<Record<string, string>>
): SessionToast[] {
    return toasts.filter(
        (toast): toast is SessionToast =>
            toast !== null && shown[toast.id] !== toast.key
    );
}
