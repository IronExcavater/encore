/** The repeat modes, in the order that the repeat control steps through them. */
export const REPEAT_MODES = ['off', 'context', 'track'] as const;

export type Repeat = (typeof REPEAT_MODES)[number];

/** The device that plays. */
export type PlaybackDevice = {
    name: string;
    /** Null when Spotify doesn't know the volume. */
    volumePercent: number | null;
    supportsVolume: boolean;
};

/** What plays now, as the app shows it: a track or an episode. */
export type PlaybackItem = {
    uri: string;
    name: string;
    /** The artists of a track, or the show of an episode. */
    artists: string[];
    /** The smallest cover image, or null when there is none. */
    imageUrl: string | null;
    durationMs: number;
};

/** The playback state at one time. Values cross to the background, so they are JSON-safe. */
export type Playback = {
    isPlaying: boolean;
    progressMs: number;
    /** When the background read the state, in milliseconds since the epoch. Progress is from this time. */
    readAt: number;
    /** Null during an ad, or when Spotify sends no item. */
    item: PlaybackItem | null;
    shuffle: boolean;
    repeat: Repeat;
    device: PlaybackDevice | null;
};
