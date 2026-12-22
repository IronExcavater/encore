import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { findMarkers } from '@encore/capture/changes';
import { MAX_TARGETS } from '@encore/capture/session';
import { Ellipsis } from '@encore/icons';
import Button from '@encore/ui/Button';
import Menu from '@encore/ui/Menu';
import MenuRow from '@encore/ui/MenuRow';
import Notice from '@encore/ui/Notice';
import ShortcutScope from '@encore/ui/ShortcutScope';
import Switch from '@encore/ui/Switch';
import Tabs from '@encore/ui/Tabs';
import Text from '@encore/ui/Text';
import Tooltip from '@encore/ui/Tooltip';

import useCapture from '@/storage/useCapture';
import { AppError } from '@/shared/AppError';
import { captureProxy } from '@/shared/captureProxy';
import { describeCapture } from '@/shared/describeCapture';
import { describeError } from '@/shared/describeError';
import useCaptureShortcut from '@/shared/useCaptureShortcut';

import EventsTab from './EventsTab';
import TargetsTab from './TargetsTab';
import Timeline from './Timeline';

/** The side panel's page, where a person steps through the last capture frame by frame. */
export default function InspectPage() {
    const capture = useCapture();
    const shortcut = useCaptureShortcut();
    // The cursor belongs to one capture, so a new capture starts at its first frame.
    const [cursor, setCursor] = useState({ startedAt: 0, frame: 0 });
    const [showOutlines, setShowOutlines] = useState(false);
    const discard = useMutation({ mutationFn: () => captureProxy.discard() });
    const { mutate: outlineFrame, error: outlineError } = useMutation({
        mutationFn: (frame: number | null) => captureProxy.outline(frame),
    });
    const sessionIndex = capture.sessions.length - 1;
    const session = capture.sessions[sessionIndex];
    const startedAt = session?.startedAt ?? null;
    const frame = cursor.startedAt === startedAt ? cursor.frame : 0;
    const outlined = showOutlines && startedAt !== null ? frame : null;

    // The outlines follow the frame, and a new capture draws its own.
    useEffect(() => {
        if (outlined === null) return;
        outlineFrame(outlined);
    }, [outlined, startedAt, outlineFrame]);
    // Turning the switch off or leaving the page clears the outlines.
    useEffect(() => {
        if (!showOutlines) return;
        return () => outlineFrame(null);
    }, [showOutlines, outlineFrame]);

    if (session === undefined) {
        const start =
            shortcut === null
                ? 'Open Encore and select Record.'
                : `Press ${shortcut} on a page, or open Encore and select Record.`;
        return (
            <Text render={<p />} className="p-4 text-subdued">
                {`No capture yet. ${start}`}
            </Text>
        );
    }

    const dropped = session.droppedTargets;
    const error = discard.error ?? outlineError;
    const failure = error === null ? null : describeError(AppError.from(error));

    return (
        <ShortcutScope className="flex flex-col gap-3 p-4">
            <div className="flex items-center justify-between gap-2">
                <Text render={<h1 />} className="font-bold">
                    {describeCapture(session, capture.sessions.length)}
                </Text>
                <Menu
                    trigger={
                        <Tooltip>
                            <Button
                                variant="tertiary"
                                size="small"
                                icon={<Ellipsis aria-hidden />}
                                aria-label="Capture options"
                            />
                        </Tooltip>
                    }
                >
                    <MenuRow onClick={() => discard.mutate()}>Discard</MenuRow>
                </Menu>
            </div>
            {failure && (
                <Notice tone="negative" detail={failure.detail}>
                    {failure.title}
                </Notice>
            )}
            <Timeline
                session={session}
                markers={findMarkers(session)}
                frame={frame}
                onFrameChange={(next) =>
                    setCursor({ startedAt: session.startedAt, frame: next })
                }
            />
            <Switch
                label="Show outlines"
                checked={showOutlines}
                onCheckedChange={(checked) => setShowOutlines(checked)}
            />
            {dropped > 0 && (
                <Notice tone="warning">
                    {`${dropped} more ${dropped === 1 ? "target wasn't" : "targets weren't"} tracked. The limit is ${MAX_TARGETS}.`}
                </Notice>
            )}
            <Tabs
                aria-label="Capture details"
                tabs={[
                    {
                        value: 'targets',
                        label: 'Targets',
                        content: (
                            <TargetsTab
                                session={session}
                                sessionIndex={sessionIndex}
                                frame={frame}
                            />
                        ),
                    },
                    {
                        value: 'events',
                        label: 'Events',
                        content: <EventsTab session={session} />,
                    },
                ]}
            />
        </ShortcutScope>
    );
}
