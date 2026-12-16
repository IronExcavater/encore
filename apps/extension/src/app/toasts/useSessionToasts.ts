import { useEffect, useRef } from 'react';
import { storage } from 'wxt/utils/storage';
import { z } from 'zod';

import { useToast, type ToastControls } from '@encore/ui/ToastProvider';

import { findUnshown, type SessionToast } from '@/shared/sessionToasts';

// Session storage remembers each toast that the browser session showed, so closing it dismisses it until the key changes.
const shownItem = storage.defineItem<unknown>('session:shownToasts');
const shownSchema = z.record(z.string(), z.string());

/** Shows each toast once in a browser session, and again when its key changes. A toast closes when its source drops it. */
export default function useSessionToasts(
    toasts: readonly (SessionToast | null)[]
): void {
    const toast = useToast();
    // The toasts and the toast functions are new each render, so the effect reads them from a ref.
    const latest = useRef({ toasts, toast });
    useEffect(() => {
        latest.current = { toasts, toast };
    });
    // The toasts that this hook shows, by ID with their key, so that it can close the ones that go out of date.
    const open = useRef(new Map<string, { key: string; toastId: string }>());
    const keys = toasts
        .map((item) => (item ? `${item.id}=${item.key}` : ''))
        .join(' ');

    useEffect(() => {
        closeStale(open.current, latest.current);
        let cancelled = false;
        void (async () => {
            const stored = shownSchema.safeParse(await shownItem.getValue());
            const shown = stored.success ? stored.data : {};
            const unshown = findUnshown(latest.current.toasts, shown);
            if (cancelled || unshown.length === 0) return;
            for (const item of unshown) {
                const { key, ...options } = item;
                const toastId = latest.current.toast.add(options);
                open.current.set(item.id, { key, toastId });
            }
            await shownItem.setValue({
                ...shown,
                ...Object.fromEntries(
                    unshown.map((item) => [item.id, item.key])
                ),
            });
        })().catch(console.error);
        return () => {
            cancelled = true;
        };
    }, [keys]);

    useEffect(() => {
        const shown = open.current;
        return () => {
            for (const { toastId } of shown.values()) {
                latest.current.toast.close(toastId);
            }
            shown.clear();
        };
    }, []);
}

function closeStale(
    shown: Map<string, { key: string; toastId: string }>,
    {
        toasts,
        toast,
    }: { toasts: readonly (SessionToast | null)[]; toast: ToastControls }
): void {
    for (const [id, { key, toastId }] of shown) {
        if (toasts.some((item) => item?.id === id && item.key === key))
            continue;
        toast.close(toastId);
        shown.delete(id);
    }
}
