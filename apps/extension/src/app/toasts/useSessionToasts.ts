import { useEffect, useRef } from 'react';
import { storage } from 'wxt/utils/storage';
import { z } from 'zod';

import { useToast } from '@encore/ui/ToastProvider';

import { findUnshown, type SessionToast } from '@/shared/sessionToasts';

// Session storage remembers each toast that the browser session showed, so closing it dismisses it until the key changes.
const shownItem = storage.defineItem<unknown>('session:shownToasts');
const shownSchema = z.record(z.string(), z.string());

/** Shows each toast once in a browser session, and again when its key changes. */
export default function useSessionToasts(
    toasts: readonly (SessionToast | null)[]
): void {
    const toast = useToast();
    // The toasts and the toast functions are new each render, so the effect reads them from a ref.
    const latest = useRef({ toasts, toast });
    useEffect(() => {
        latest.current = { toasts, toast };
    });
    const keys = toasts
        .map((item) => (item ? `${item.id}=${item.key}` : ''))
        .join(' ');

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            const stored = shownSchema.safeParse(await shownItem.getValue());
            const shown = stored.success ? stored.data : {};
            const unshown = findUnshown(latest.current.toasts, shown);
            if (cancelled || unshown.length === 0) return;
            for (const item of unshown) {
                const { key: _key, ...options } = item;
                latest.current.toast.add(options);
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
}
