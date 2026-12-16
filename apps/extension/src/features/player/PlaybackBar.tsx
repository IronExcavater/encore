import { useState } from 'react';

import { Pause, Play, SkipBack, SkipForward } from '@encore/icons';
import Button from '@encore/ui/Button';
import Marquee from '@encore/ui/Marquee';
import Notice from '@encore/ui/Notice';
import Skeleton from '@encore/ui/Skeleton';
import Text from '@encore/ui/Text';
import Tooltip from '@encore/ui/Tooltip';

import PermissionsDialog from '@/features/auth/PermissionsDialog';
import useAuth from '@/features/auth/useAuth';
import usePermission from '@/features/auth/usePermission';
import { AppError } from '@/shared/AppError';
import { describeError } from '@/shared/describeError';

import SeekBar from './SeekBar';
import usePlayback from './usePlayback';
import usePlayerControl from './usePlayerControl';

const SECTION_PROPS = {
    'aria-label': 'Playback',
    className: 'grid shrink-0 gap-2 border-t border-faint px-3 py-2',
} as const;

// One text for the refusal, from the one place that turns errors into words.
const PREMIUM_TEXT = describeError(
    new AppError('premium_required', 'spotify')
).title;

/** What plays on the person's Spotify, with controls for a Premium account. */
export default function PlaybackBar() {
    const auth = useAuth();
    const canRead = usePermission('user-read-playback-state');
    const canControl = usePermission('user-modify-playback-state');
    const playback = usePlayback(canRead);
    const control = usePlayerControl();
    const [isReviewing, setReviewing] = useState(false);

    if (!canRead) {
        return (
            <section {...SECTION_PROPS}>
                <div className="flex items-center justify-between gap-2">
                    <Text className="text-subdued">See what plays here</Text>
                    <Button size="small" onClick={() => setReviewing(true)}>
                        Review permissions
                    </Button>
                </div>
                <PermissionsDialog
                    open={isReviewing}
                    onOpenChange={setReviewing}
                    scopes={auth.missingScopes}
                />
            </section>
        );
    }

    if (playback.isPending) {
        return (
            <section {...SECTION_PROPS} aria-busy>
                <div className="flex items-center gap-3">
                    <Skeleton loading>
                        <div className="size-10 rounded-small" />
                    </Skeleton>
                    <Skeleton loading>
                        <Text>Loading playback</Text>
                    </Skeleton>
                </div>
            </section>
        );
    }

    if (playback.isError) {
        const error = describeError(AppError.from(playback.error));
        return (
            <section {...SECTION_PROPS}>
                <Notice tone="negative" detail={error.detail}>
                    {error.title}
                </Notice>
            </section>
        );
    }

    const state = playback.data;
    const item = state?.item;
    if (!state || !item) {
        return (
            <section {...SECTION_PROPS}>
                <Text className="text-subdued">Nothing is playing</Text>
            </section>
        );
    }

    const isLocked = !canControl || control.isPremiumMissing;
    const lockReason = canControl
        ? PREMIUM_TEXT
        : 'Needs permission to control playback';
    const failure =
        control.error && control.error.code !== 'premium_required'
            ? describeError(control.error)
            : null;

    return (
        <section {...SECTION_PROPS}>
            <div className="flex items-center gap-3">
                {item.imageUrl ? (
                    <img
                        src={item.imageUrl}
                        alt=""
                        draggable={false}
                        className="size-10 shrink-0 rounded-small"
                    />
                ) : (
                    <div className="size-10 shrink-0 rounded-small bg-raised" />
                )}
                <div className="min-w-0 flex-1">
                    <Marquee play="hover">
                        <Text className="font-bold">{item.name}</Text>
                    </Marquee>
                    <Text className="text-small text-subdued" maxLines={1}>
                        {item.artists.join(', ')}
                    </Text>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                    <Tooltip>
                        <Button
                            variant="tertiary"
                            icon={<SkipBack />}
                            aria-label="Previous"
                            disabled={isLocked}
                            onClick={() => control.send({ type: 'previous' })}
                        />
                    </Tooltip>
                    <Tooltip>
                        <Button
                            variant="primary"
                            icon={state.isPlaying ? <Pause /> : <Play />}
                            aria-label={state.isPlaying ? 'Pause' : 'Play'}
                            disabled={isLocked}
                            onClick={() =>
                                control.send({
                                    type: state.isPlaying ? 'pause' : 'play',
                                })
                            }
                        />
                    </Tooltip>
                    <Tooltip>
                        <Button
                            variant="tertiary"
                            icon={<SkipForward />}
                            aria-label="Next"
                            disabled={isLocked}
                            onClick={() => control.send({ type: 'next' })}
                        />
                    </Tooltip>
                </div>
            </div>
            <SeekBar
                playback={state}
                disabled={isLocked}
                onSeek={(positionMs) =>
                    control.send({ type: 'seek', positionMs })
                }
            />
            {/* A disabled button takes no hover or focus, so the reason shows as text and not in a tooltip. */}
            {isLocked && (
                <Text className="text-small text-subdued">{lockReason}</Text>
            )}
            {failure && (
                <Notice tone="negative" detail={failure.detail}>
                    {failure.title}
                </Notice>
            )}
        </section>
    );
}
