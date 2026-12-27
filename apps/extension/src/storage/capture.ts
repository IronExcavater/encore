import { z } from 'zod';
import { storage } from 'wxt/utils/storage';

import { sessionSchema } from '@encore/capture/session';

import { ERROR_CODES, ERROR_SOURCES } from '@/shared/AppError';

const captureSchema = z.object({
    /** While it is `picking`, a person picks the element to record. */
    status: z.enum(['idle', 'picking', 'recording']),
    /** The tab of the last capture, which "Capture again" uses. */
    tabId: z.number().nullable(),
    /** While a pick or a capture runs, the tab of the capture before it, which comes back when the new one is lost. */
    previousTabId: z.number().nullable().optional(),
    /** The host of that tab, like `example.com`, which the popup names while it records. */
    host: z.string().nullable(),
    /** The first session and the last attempt after it, so a person can compare a fix with the bug. */
    sessions: z.array(sessionSchema),
    error: z
        .object({
            code: z.enum(ERROR_CODES),
            source: z.enum(ERROR_SOURCES),
            detail: z.string().optional(),
        })
        .nullable(),
});

export type CaptureState = z.infer<typeof captureSchema>;

const IDLE_CAPTURE: CaptureState = {
    status: 'idle',
    tabId: null,
    host: null,
    sessions: [],
    error: null,
};

/** The capture state, which only the background writes. Session storage clears it when the browser closes. */
export const captureItem = storage.defineItem<unknown>('session:capture');

/** Reads the stored state, which an older version may have written. */
export function readCapture(value: unknown): CaptureState {
    const result = captureSchema.safeParse(value);
    return result.success ? result.data : IDLE_CAPTURE;
}
