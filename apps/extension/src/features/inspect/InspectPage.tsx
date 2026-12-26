import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { browser, type Browser } from 'wxt/browser';

import { findFindings, findMarkers } from '@encore/capture/changes';
import { repeatsAction } from '@encore/capture/report';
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

import type { OutlineInput } from '@/features/capture/captureService';
import ReportTab from '@/features/report/ReportTab';
import useCapture from '@/storage/useCapture';
import CaptureNotice from '@/shared/CaptureNotice';
import { captureProxy } from '@/shared/captureProxy';
import { describeCapture } from '@/shared/describeCapture';
import RecordingStatus from '@/shared/RecordingStatus';
import { requestSite } from '@/shared/requestSite';
import { OUTLINES_PORT } from '@/shared/services';
import useCaptureShortcut from '@/shared/useCaptureShortcut';

import EventsTab from './EventsTab';
import FindingList from './FindingList';
import { readBoxes } from './readBoxes';
import TargetsTab from './TargetsTab';
import Timeline from './Timeline';

/** The side panel's page, where a person steps through the last capture frame by frame. */
export default function InspectPage() {
    const capture = useCapture();
    const shortcut = useCaptureShortcut();
    // The cursor belongs to one capture, so a new capture starts at its first frame.
    const [cursor, setCursor] = useState({ startedAt: 0, frame: 0 });
    const [showOutlines, setShowOutlines] = useState(false);
    // A hidden tab unmounts, so the page keeps the text while a person looks at another one.
    const [expected, setExpected] = useState('');
    const [comparison, setComparison] = useState<{
        startedAt: number;
        isOn: boolean;
    } | null>(null);
    const discard = useMutation({ mutationFn: () => captureProxy.discard() });
    const stop = useMutation({ mutationFn: () => captureProxy.stop() });
    const captureAgain = useMutation({
        mutationFn: async (allowed: Promise<boolean>) => {
            await allowed;
            await captureProxy.captureAgain();
        },
    });
    const outline = useMutation({
        mutationFn: (input: OutlineInput) => captureProxy.outline(input),
    });
    const sessionIndex = capture.sessions.length - 1;
    const session = capture.sessions[sessionIndex];
    const startedAt = session?.startedAt ?? null;
    const frame = cursor.startedAt === startedAt ? cursor.frame : 0;

    // The outlines follow the frame, and a new capture draws its own.
    const { mutate: outlineFrame } = outline;
    const { tabId } = capture;
    useEffect(() => {
        if (!showOutlines || session === undefined || tabId === null) return;
        const { origin } = session;
        outlineFrame({ tabId, origin, boxes: readBoxes(session, frame) });
    }, [showOutlines, session, tabId, frame, outlineFrame]);
    // The page clears its outlines once no inspector holds its port, also when this document closes or reloads.
    useEffect(() => {
        if (!showOutlines) return;
        const ports = new Set<Browser.runtime.Port>();
        const hold = (port: Browser.runtime.Port) => {
            if (port.name === OUTLINES_PORT) ports.add(port);
        };
        browser.runtime.onConnect.addListener(hold);
        return () => {
            browser.runtime.onConnect.removeListener(hold);
            for (const port of ports) port.disconnect();
        };
    }, [showOutlines]);

    const isRecording = capture.status === 'recording';
    const notice = (
        <CaptureNotice calls={[discard, stop, captureAgain, outline]} />
    );

    if (session === undefined) {
        const start =
            shortcut === null
                ? 'Open Encore and select Record.'
                : `Press ${shortcut} on a page, or open Encore and select Record.`;
        return (
            <div className="flex flex-col gap-3 p-4">
                {notice}
                {isRecording ? (
                    <RecordingStatus
                        host={capture.host}
                        loading={stop.isPending}
                        onStop={() => stop.mutate()}
                    />
                ) : (
                    <Text render={<p />} className="text-subdued">
                        {`No capture yet. ${start}`}
                    </Text>
                )}
            </div>
        );
    }

    const markers = findMarkers(session);
    const findings = findFindings(session);
    const moveTo = (next: number) =>
        setCursor({ startedAt: session.startedAt, frame: next });
    const dropped = session.droppedTargets;
    const first = sessionIndex > 0 ? capture.sessions[0] : undefined;
    // A person picks for one capture, and the next one compares when it repeats the first.
    const compares =
        comparison?.startedAt === session.startedAt
            ? comparison.isOn
            : first !== undefined && repeatsAction(session, first);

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
            {notice}
            <FindingList
                session={session}
                findings={findings}
                markers={markers}
                onFrameChange={moveTo}
            />
            <Timeline
                session={session}
                markers={markers}
                findings={findings}
                frame={frame}
                onFrameChange={moveTo}
            />
            <div className="flex items-center justify-between gap-2">
                <Switch
                    label="Show outlines"
                    checked={showOutlines}
                    onCheckedChange={(checked) => setShowOutlines(checked)}
                />
                {isRecording ? (
                    <Button
                        tone="negative"
                        loading={stop.isPending}
                        onClick={() => stop.mutate()}
                    >
                        Stop
                    </Button>
                ) : (
                    <Button
                        loading={captureAgain.isPending}
                        onClick={() =>
                            captureAgain.mutate(requestSite(session.origin))
                        }
                    >
                        Capture again
                    </Button>
                )}
            </div>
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
                        content: (
                            <EventsTab
                                session={session}
                                onFrameChange={moveTo}
                            />
                        ),
                    },
                    {
                        value: 'report',
                        label: 'Report',
                        content: (
                            <ReportTab
                                session={session}
                                first={first}
                                compares={compares}
                                onComparesChange={(isOn) =>
                                    setComparison({
                                        startedAt: session.startedAt,
                                        isOn,
                                    })
                                }
                                expected={expected}
                                onExpectedChange={setExpected}
                            />
                        ),
                    },
                ]}
            />
        </ShortcutScope>
    );
}
