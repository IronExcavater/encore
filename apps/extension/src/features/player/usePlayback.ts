import {
    useQuery,
    useQueryClient,
    type UseQueryResult,
} from '@tanstack/react-query';
import { createProxyService } from '@webext-core/proxy-service';

import type { Playback } from '@/shared/playback';
import { PLAYER_SERVICE } from '@/shared/services';

import { PLAYBACK_KEY, pollInterval } from './playbackCache';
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
            if (next === null) return null;
            const previous = queryClient.getQueryData<Playback | null>(
                PLAYBACK_KEY
            );
            return keepForward(previous ?? undefined, next, Date.now());
        },
        refetchInterval: (query) => pollInterval(query.state.data),
        refetchIntervalInBackground: false,
        enabled,
    });
}
