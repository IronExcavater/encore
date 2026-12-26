import { z } from 'zod';

const outlineBoxSchema = z.object({
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
    label: z.string(),
});

const recorderMessageSchema = z.discriminatedUnion('type', [
    z.object({ type: z.literal('start') }),
    z.object({ type: z.literal('stop') }),
    // Asks whether a capture runs in the page.
    z.object({ type: z.literal('check') }),
    // An empty list clears the outlines.
    z.object({
        type: z.literal('outline'),
        /** The origin of the capture, which the page must still show. */
        origin: z.string(),
        boxes: z.array(outlineBoxSchema),
    }),
]);

/** A message from the background to the recorder in a page. */
export type RecorderMessage = z.infer<typeof recorderMessageSchema>;

/** Reads a message in the content script, or `null` when it isn't one of ours. */
export function readRecorderMessage(value: unknown): RecorderMessage | null {
    const result = recorderMessageSchema.safeParse(value);
    return result.success ? result.data : null;
}
