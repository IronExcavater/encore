import {
    getPlayback,
    next,
    pause,
    play,
    previous,
    seek,
} from '@/integrations/spotify/player';

/** The background service that reads and controls playback. Every call needs a signed-in person. */
export const playerService = { getPlayback, play, pause, next, previous, seek };

export type PlayerService = typeof playerService;
