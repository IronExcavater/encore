import { z } from 'zod';

const recorderMessageSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('start') }),
    z.object({ type: z.literal('stop') }),
]);

/** A message from the background to the recorder in a page. */
export type RecorderMessage = z.infer<typeof recorderMessageSchema>;

/** Reads a message in the content script, or `null` when it isn't one of ours. */
export function readRecorderMessage(value: unknown): RecorderMessage | null {
    const result = recorderMessageSchema.safeParse(value);
    return result.success ? result.data : null;
}
