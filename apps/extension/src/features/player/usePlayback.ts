import {
    useQuery,
    useQueryClient,
    type UseQueryResult,
} from '@tanstack/react-query';
import { createProxyService } from '@webext-core/proxy-service';

import type { Playback } from '@/shared/playback';
import { PLAYER_SERVICE } from '@/shared/services';

import {
    CONTROL_KEY,
    HOLD_KEY,
    type Hold,
    isStale,
    PLAYBACK_KEY,
    pollInterval,
} from './playbackCache';
import { keepForward } from './progress';

const player = createProxyService(PLAYER_SERVICE);

/** The playback state, polled while the surface shows. Null when nothing plays on any device. */
export default function usePlayback(
    enabled: boolean
): UseQueryResult<Playback | null> {
    const queryClient = useQueryClient();
    return useQuery({
        queryKey: PLAYBACK_KEY,
        queryFn: async () => {
            const next = await player.getPlayback();
            const now = Date.now();
            const shown = queryClient.getQueryData<Playback | null>(
                PLAYBACK_KEY
            );
            // Spotify can't show a control that it hasn't answered yet, so the poll keeps the shown state.
            const isPending =
                queryClient.isMutating({ mutationKey: CONTROL_KEY }) > 0;
            if (isPending) return shown ?? null;
            const hold = queryClient.getQueryData<Hold>(HOLD_KEY);
            if (isStale(hold, next, now)) return shown ?? null;
            queryClient.removeQueries({ queryKey: HOLD_KEY, exact: true });
            if (next === null) return null;
            return keepForward(shown ?? undefined, next, now);
        },
        refetchInterval: (query) => pollInterval(query.state.data),
        refetchIntervalInBackground: false,
        enabled,
    });
}
