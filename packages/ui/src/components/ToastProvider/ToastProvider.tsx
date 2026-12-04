import { createContext, use, type ReactNode } from 'react';
import { Toast as BaseToast } from '@base-ui/react/toast';

import Toast, { type ToastData } from './Toast';

/** What a toast says: a plain message, a success, an error, or work that is still going on. */
export type ToastTone = 'neutral' | 'positive' | 'negative' | 'pending';

export type ToastOptions = {
    /** An id of your own. A toast with the id of one that shows changes that one, so a message never shows twice. */
    id?: string | undefined;
    title: ReactNode;
    /** A second line with more about the message. */
    description?: ReactNode;
    /** A pending toast stays until it changes, and a negative toast interrupts a screen reader. */
    tone?: ToastTone | undefined;
    /** A button that undoes or retries the work, like `{ label: 'Undo', onClick: restore }`. It closes the toast. `update` with `action: undefined` removes it. */
    action?: ToastData['action'];
    /** How long the toast shows, in milliseconds. `0` keeps it until a person closes it. */
    timeout?: number | undefined;
};

export type ToastPromiseOptions<Value> = {
    pending: ToastOptions;
    positive: ToastOptions | ((value: Value) => ToastOptions);
    negative: ToastOptions | ((error: unknown) => ToastOptions);
};

export type ToastControls = {
    /** Shows a toast and gives its id. */
    add: (options: ToastOptions) => string;
    /** Changes a toast in place, like a pending toast that ends in a success. */
    update: (id: string, options: Partial<ToastOptions>) => void;
    /** Closes one toast, or every toast without an id. */
    close: (id?: string) => void;
    /** Shows a pending toast while the promise runs, then its result. It gives back the promise's value. */
    promise: <Value>(
        promise: Promise<Value>,
        options: ToastPromiseOptions<Value>
    ) => Promise<Value>;
};

export type ToastProviderProps = {
    children?: ReactNode;
    /** How many toasts show at once. The others wait until one closes. */
    limit?: number;
    /** How long a toast shows, in milliseconds. A pointer or focus on the toasts, or a move to another window, pauses it. */
    timeout?: number;
    /** The name of the toast region, which F6 moves focus to. */
    label?: string;
    /** What a screen reader says on the close button of a toast. */
    closeLabel?: string;
};

const ProviderContext = createContext(false);

/**
 * Shows toasts, the short messages about an action, like "Added to playlist", at the bottom of the surface. Put one at
 * the root of the app, and show a toast with `useToast`. The newest toast is in front, and the stack opens on a pointer
 * or focus.
 */
export default function ToastProvider({
    children,
    limit = 3,
    timeout = 5000,
    label = 'Notifications',
    closeLabel = 'Close',
}: ToastProviderProps) {
    return (
        <BaseToast.Provider limit={limit} timeout={timeout}>
            <ProviderContext value>{children}</ProviderContext>
            <BaseToast.Portal>
                <BaseToast.Viewport
                    className="toast-viewport"
                    aria-label={label}
                >
                    <ToastList closeLabel={closeLabel} />
                </BaseToast.Viewport>
            </BaseToast.Portal>
        </BaseToast.Provider>
    );
}

function ToastList({ closeLabel }: { closeLabel: string }) {
    const { toasts } = BaseToast.useToastManager<ToastData>();
    return toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} closeLabel={closeLabel} />
    ));
}

/** Gives the functions that show, change and close toasts. */
export function useToast(): ToastControls {
    if (!use(ProviderContext)) {
        throw new Error('useToast needs a ToastProvider around it.');
    }
    const manager = BaseToast.useToastManager<ToastData>();

    const add = (options: ToastOptions) => manager.add(toBase(options));
    const update = (id: string, options: Partial<ToastOptions>) => {
        const { id: _id, ...changes } = toBase(options);
        manager.update(id, changes);
    };
    const promise = async <Value,>(
        work: Promise<Value>,
        { pending, positive, negative }: ToastPromiseOptions<Value>
    ) => {
        const id = add({ ...pending, tone: 'pending' });
        // A result sets its own timeout, so a pending timeout doesn't stay on it.
        try {
            const value = await work;
            const result =
                typeof positive === 'function' ? positive(value) : positive;
            update(id, {
                ...result,
                timeout: result.timeout,
                tone: 'positive',
            });
            return value;
        } catch (error) {
            const result =
                typeof negative === 'function' ? negative(error) : negative;
            update(id, {
                ...result,
                timeout: result.timeout,
                tone: 'negative',
            });
            throw error;
        }
    };
    return { add, update, close: manager.close, promise };
}

// Base UI keeps a loading toast open and starts its timer when the type changes, so pending is its loading type.
// An update without an action keeps the old one, and an action of undefined removes it.
function toBase(options: Partial<ToastOptions>) {
    const { tone, action, ...rest } = options;
    return {
        ...rest,
        ...(tone !== undefined && {
            type: tone === 'pending' ? 'loading' : tone,
            priority:
                tone === 'negative' ? ('high' as const) : ('low' as const),
        }),
        ...('action' in options && { data: { action } }),
    };
}
