import { z } from 'zod';

/** How much of a capture the recorder keeps, in milliseconds back from the last frame. */
export const LIMIT_MS = 10_000;

/** The most elements that one capture tracks. */
export const MAX_TARGETS = 32;

/** The most boxes that one capture keeps, so two captures fit in the 10 MB of the browser's session storage. */
export const MAX_SAMPLES = 40_000;

/** The only keys that the recorder hears, so it never keeps what a person types. */
export const NAMED_KEYS = [
    'Escape',
    'Enter',
    'Tab',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
] as const;

const boxSchema = z.object({
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
});

const sampleSchema = boxSchema.extend({ opacity: z.number() });

const targetSchema = z.object({
    /** The element as its tag, id, role, test ID and two classes, like `div[role=menu].menu-popup`. */
    identifier: z.string(),
    /** The name that the person gave the target, like `Column menu`. */
    name: z.string().optional(),
    /** Why the recorder tracks it. */
    reason: z.enum(['pointer', 'popup', 'picked']),
});

const frameSchema = z.object({
    /** Milliseconds from the first frame or event that the capture keeps. */
    time: z.number(),
    /** `samples[i]` is `targets[i]`. `null` is a target out of the page or with no box, and a missing index isn't tracked yet. */
    samples: z.array(sampleSchema.nullable()),
    /** How far the document scrolls past the viewport, in px. */
    overflow: z.object({ x: z.number(), y: z.number() }),
    /** The identifier of the focused element. */
    focus: z.string().nullable(),
    /** How long the recorder's reads took in this frame. */
    readMs: z.number(),
});

const eventSchema = z.object({
    time: z.number(),
    type: z.enum(['pointerdown', 'pointerup', 'key']),
    /** The index of the target that got the event. */
    target: z.number().nullable(),
    x: z.number().optional(),
    y: z.number().optional(),
    key: z.enum(NAMED_KEYS).optional(),
});

/** A capture as plain data, which storage and messaging can carry. */
export const sessionSchema = z.object({
    version: z.literal(1),
    /** The page's origin only, never its full URL. */
    origin: z.string(),
    /** When the capture started, in milliseconds since the epoch. */
    startedAt: z.number(),
    viewport: z.object({ width: z.number(), height: z.number() }),
    targets: z.array(targetSchema),
    frames: z.array(frameSchema),
    events: z.array(eventSchema),
    /** The time of the last sample, which can be after the last frame because the recorder trims quiet ones. */
    endTime: z.number(),
    /** How many more targets the capture saw past `MAX_TARGETS`. */
    droppedTargets: z.number(),
});

export type Box = z.infer<typeof boxSchema>;
/** One target in one frame. */
export type TargetSample = z.infer<typeof sampleSchema>;
export type Target = z.infer<typeof targetSchema>;
export type Frame = z.infer<typeof frameSchema>;
export type PageEvent = z.infer<typeof eventSchema>;
export type Session = z.infer<typeof sessionSchema>;

/** Reads a session that crossed messaging or storage. Throws a `ZodError` when it doesn't match. */
export function parseSession(value: unknown): Session {
    return sessionSchema.parse(value);
}

/** The items at or after a time. */
export function pruneFrames<T extends { time: number }>(
    items: readonly T[],
    from: number
): T[] {
    return items.filter((item) => item.time >= from);
}

/** The name that a report and the inspector show for a target. */
export function targetName(target: Target): string {
    return target.name ?? target.identifier;
}
