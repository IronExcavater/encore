import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createProxyService } from '@webext-core/proxy-service';
import { useState } from 'react';

import { useToast } from '@encore/ui/ToastProvider';

import { AppError } from '@/shared/AppError';
import { describeError } from '@/shared/describeError';
import type { Playback } from '@/shared/playback';
import { PLAYER_SERVICE } from '@/shared/services';

import {
    applyControl,
    type Control,
    HOLD_KEY,
    holdControl,
    PLAYBACK_KEY,
} from './playbackCache';

const player = createProxyService(PLAYER_SERVICE);

function sendControl(control: Control): Promise<void> {
    switch (control.type) {
        case 'play':
            return player.play();
        case 'pause':
            return player.pause();
        case 'next':
            return player.next();
        case 'previous':
            return player.previous();
        case 'seek':
            return player.seek(control.positionMs);
        case 'shuffle':
            return player.setShuffle(control.state);
        case 'repeat':
            return player.setRepeat(control.state);
        case 'volume':
            return player.setVolume(control.percent);
    }
}

/** Sends controls to Spotify. A failure shows in a toast. */
export type PlayerControl = {
    send: (control: Control) => void;
    /** True once Spotify refuses a control because the account has no Premium. */
    isPremiumMissing: boolean;
};

/** Sends a control and shows its result at once, then the poll confirms it. A failure puts the old state back. */
export default function usePlayerControl(): PlayerControl {
    const queryClient = useQueryClient();
    const toast = useToast();
    // The account doesn't change while the hook lives, so one refusal is enough.
    const [isPremiumMissing, setPremiumMissing] = useState(false);
    const mutation = useMutation({
        mutationFn: sendControl,
        // Spotify doesn't keep the order of calls that overlap, so each control waits for the one before it.
        scope: { id: 'playback-control' },
        onMutate: async (control) => {
            await queryClient.cancelQueries({ queryKey: PLAYBACK_KEY });
            const previous = queryClient.getQueryData<Playback | null>(
                PLAYBACK_KEY
            );
            if (previous === undefined) return { previous, shown: null };
            // The cache keeps its own copy, so the context holds that copy for later identity checks.
            const shown =
                queryClient.setQueryData<Playback | null>(
                    PLAYBACK_KEY,
                    applyControl(previous, control, Date.now())
                ) ?? null;
            // Next and previous show nothing new until the poll, so only a changed state waits for Spotify.
            if (shown !== previous && shown !== null) {
                queryClient.setQueryData(
                    HOLD_KEY,
                    holdControl(shown, Date.now())
                );
            }
            return { previous, shown };
        },
        onSuccess: (_data, _control, context) => {
            // Spotify's state lags from the time it accepts the control, so the hold starts again then.
            // A newer control holds its own state, so an older one doesn't take the hold back.
            const isLatest =
                queryClient.getQueryData(PLAYBACK_KEY) === context.shown;
            if (
                isLatest &&
                context.shown !== null &&
                context.shown !== context.previous
            ) {
                queryClient.setQueryData(
                    HOLD_KEY,
                    holdControl(context.shown, Date.now())
                );
            }
        },
        onError: (error, _control, context) => {
            queryClient.removeQueries({ queryKey: HOLD_KEY, exact: true });
            if (context?.previous !== undefined) {
                queryClient.setQueryData(PLAYBACK_KEY, context.previous);
            }
            const appError = AppError.from(error);
            const text = describeError(appError);
            // One ID keeps one toast, so a second failure changes it and doesn't add another.
            toast.add({
                id: 'playback-control',
                title: text.title,
                description: text.detail,
                tone: 'negative',
            });
            if (appError.code === 'premium_required') setPremiumMissing(true);
        },
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: PLAYBACK_KEY }),
    });

    return {
        send: (control) => mutation.mutate(control),
        isPremiumMissing,
    };
}
