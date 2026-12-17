import type { ReactNode } from 'react';

import AppProviders from '@/app/providers';
import type { Surface } from '@/app/surface/types';
import type { AuthStatus } from '@/features/auth/authService';
import type { PlayerService } from '@/features/player/playerService';
import { predictProgress } from '@/features/player/progress';
import { AppError } from '@/shared/AppError';
import type { Playback } from '@/shared/playback';

import { TRACKS } from '../ui/shared';

const [FIRST_TRACK] = TRACKS;

/** A signed-in account with every permission that the app asks for. */
export const SIGNED_IN: AuthStatus = {
    signedIn: true,
    canSignIn: true,
    error: null,
    missingScopes: [],
};

/** A track that plays on another device, part of the way in. */
export const PLAYING: Playback = {
    isPlaying: true,
    progressMs: 44_000,
    readAt: Date.now(),
    shuffle: false,
    repeat: 'off',
    device: {
        name: 'Kitchen speaker',
        volumePercent: 48,
        supportsVolume: true,
    },
    item: {
        uri: 'spotify:track:glass-harbour',
        name: FIRST_TRACK?.title ?? 'Glass Harbour',
        artists: [FIRST_TRACK?.artist ?? 'Lumen Fields'],
        imageUrl: FIRST_TRACK?.cover ?? null,
        durationMs: 229_000,
    },
};

type AppFrameProps = {
    surface: Surface;
    children: ReactNode;
};

/** The app's providers around a part of the extension, at the popup's usual width. */
export function AppFrame({ surface, children }: AppFrameProps) {
    return (
        <AppProviders surface={surface}>
            <div className="w-90">{children}</div>
        </AppProviders>
    );
}

/** A player that keeps its own state, so a control changes what the next poll reads, like Spotify does. */
export function pretendPlayer(
    start: Playback | null,
    { hasPremium = true }: { hasPremium?: boolean } = {}
): PlayerService {
    let state = start;
    const read = () =>
        state && {
            ...state,
            progressMs: predictProgress(state, Date.now()),
            readAt: Date.now(),
        };
    const change = async (next: (playback: Playback) => Playback) => {
        if (!hasPremium) {
            throw new AppError('premium_required', 'spotify', {
                detail: 'Player command failed: Premium required',
            });
        }
        const current = read();
        if (current) state = next(current);
    };
    return {
        getPlayback: async () => read(),
        play: () => change((playback) => ({ ...playback, isPlaying: true })),
        pause: () => change((playback) => ({ ...playback, isPlaying: false })),
        next: () => change((playback) => ({ ...playback, progressMs: 0 })),
        previous: () => change((playback) => ({ ...playback, progressMs: 0 })),
        seek: (positionMs) =>
            change((playback) => ({ ...playback, progressMs: positionMs })),
        setShuffle: (shuffle) =>
            change((playback) => ({ ...playback, shuffle })),
        setRepeat: (repeat) => change((playback) => ({ ...playback, repeat })),
        setVolume: (percent) =>
            change((playback) => ({
                ...playback,
                device: playback.device && {
                    ...playback.device,
                    volumePercent: percent,
                },
            })),
    };
}
