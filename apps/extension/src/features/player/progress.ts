import type { Playback } from '@/shared/playback';

// A poll can lag the prediction by the request time, so a small lag is noise and not a seek.
export const MAX_LAG_MS = 1500;

/** The progress at `now`, from the progress at the read. It stops at the end of the item. */
export function predictProgress(playback: Playback, now: number): number {
    if (!playback.isPlaying) return playback.progressMs;
    const progress = playback.progressMs + (now - playback.readAt);
    const duration = playback.item?.durationMs ?? Infinity;
    return Math.min(progress, duration);
}

/** The next playback, but with the earlier prediction when the poll of the same item only lags it a little. */
export function keepForward(
    previous: Playback | undefined,
    next: Playback,
    now: number
): Playback {
    if (previous === undefined) return next;
    if (previous.item?.uri !== next.item?.uri) return next;
    const predicted = predictProgress(previous, now);
    const lag = predicted - predictProgress(next, now);
    if (lag <= 0 || lag > MAX_LAG_MS) return next;
    return { ...next, progressMs: predicted, readAt: now };
}

/** A time as m:ss, or h:mm:ss from one hour. */
export function formatTime(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor(totalSeconds / 60) % 60;
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    if (hours === 0) return `${minutes}:${seconds}`;
    return `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`;
}
