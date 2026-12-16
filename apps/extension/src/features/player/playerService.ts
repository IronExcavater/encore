import {
    getPlayback,
    next,
    pause,
    play,
    previous,
    seek,
    setRepeat,
    setShuffle,
    setVolume,
} from '@/integrations/spotify/player';

/** The background service that reads and controls playback. Every call needs a signed-in person. */
export const playerService = {
    getPlayback,
    play,
    pause,
    next,
    previous,
    seek,
    setShuffle,
    setRepeat,
    setVolume,
};

export type PlayerService = typeof playerService;
