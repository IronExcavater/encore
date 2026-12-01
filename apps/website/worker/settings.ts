import { z } from 'zod';

// Secrets come from `wrangler secret put` in production and from `.env` in local dev, so the Worker checks them.
const settingsSchema = z.object({
    GENIUS_ACCESS_TOKEN: z.string().min(1),
});

/** The secrets that the Worker needs, after a check. */
export type Settings = z.infer<typeof settingsSchema>;

/** The checked secrets, or null when one is missing. A missing secret is logged by name, never by value. */
export function readSettings(env: Env): Settings | null {
    const result = settingsSchema.safeParse(env);
    if (result.success) return result.data;

    const missing = result.error.issues.map((issue) => issue.path.join('.'));
    console.error(`The Worker is missing secrets: ${missing.join(', ')}`);
    return null;
}
