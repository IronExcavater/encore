import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createProxyService } from '@webext-core/proxy-service';
import { useState } from 'react';

import { AppError } from '@/shared/AppError';
import type { Playback } from '@/shared/playback';
import { PLAYER_SERVICE } from '@/shared/services';

import { applyControl, type Control, PLAYBACK_KEY } from './playbackCache';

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
    }
}

/** Sends controls to Spotify, the control that runs, and the last failure. */
export type PlayerControl = {
    send: (control: Control) => void;
    pending: Control['type'] | null;
    error: AppError | null;
    /** True once Spotify refuses a control because the account has no Premium. */
    isPremiumMissing: boolean;
};

/** Sends a control and shows its result at once, then the poll confirms it. A failure puts the old state back. */
export default function usePlayerControl(): PlayerControl {
    const queryClient = useQueryClient();
    // The account doesn't change while the hook lives, so one refusal is enough.
    const [isPremiumMissing, setPremiumMissing] = useState(false);
    const mutation = useMutation({
        mutationFn: sendControl,
        onMutate: async (control) => {
            await queryClient.cancelQueries({ queryKey: PLAYBACK_KEY });
            const previous = queryClient.getQueryData<Playback | null>(
                PLAYBACK_KEY
            );
            if (previous !== undefined) {
                queryClient.setQueryData(
                    PLAYBACK_KEY,
                    applyControl(previous, control, Date.now())
                );
            }
            return { previous };
        },
        onError: (error, _control, context) => {
            if (context?.previous !== undefined) {
                queryClient.setQueryData(PLAYBACK_KEY, context.previous);
            }
            if (AppError.from(error).code === 'premium_required') {
                setPremiumMissing(true);
            }
        },
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: PLAYBACK_KEY }),
    });

    return {
        send: (control) => mutation.mutate(control),
        pending: mutation.isPending ? mutation.variables.type : null,
        error: mutation.error ? AppError.from(mutation.error) : null,
        isPremiumMissing,
    };
}
