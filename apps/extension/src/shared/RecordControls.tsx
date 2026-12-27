import { useMutation } from '@tanstack/react-query';

import Button from '@encore/ui/Button';
import Link from '@encore/ui/Link';
import Text from '@encore/ui/Text';

import useCapture from '@/storage/useCapture';

import CaptureNotice, { type CaptureCall } from './CaptureNotice';
import { captureProxy } from './captureProxy';
import { requestSite } from './requestSite';
import useActiveTab from './useActiveTab';
import useCaptureShortcut from './useCaptureShortcut';

type RecordInput = { tabId: number; allowed: Promise<boolean> };

type RecordControlsProps = {
    /** The page's other calls, whose errors show with the errors of these controls. */
    calls: readonly CaptureCall[];
};

/** Starts and stops a capture of the tab in front, and shows the steps of a first one. */
export default function RecordControls({ calls }: RecordControlsProps) {
    const capture = useCapture();
    // The tab loads with the page, so a click can ask for the site before any await.
    const activeTab = useActiveTab();
    const record = useMutation({
        mutationFn: async ({ tabId, allowed }: RecordInput) => {
            // A refusal still records the tab through activeTab.
            await allowed;
            await captureProxy.start(tabId);
        },
    });
    const stop = useMutation({ mutationFn: () => captureProxy.stop() });

    const startRecording = () => {
        if (activeTab?.id === undefined) return;
        record.mutate({
            tabId: activeTab.id,
            allowed: requestSite(activeTab.url),
        });
    };

    const hasCapture = capture.sessions.length > 0;
    // A click in a side panel grants no access, so Encore can't see a tab that no gesture or allowed site opened.
    const isHidden = activeTab !== null && activeTab.url === undefined;

    return (
        <div className="flex flex-col items-start gap-3">
            <CaptureNotice calls={[record, stop, ...calls]} />
            {capture.status === 'recording' ? (
                <>
                    <Button
                        variant="primary"
                        tone="negative"
                        loading={stop.isPending}
                        onClick={() => stop.mutate()}
                    >
                        Stop
                    </Button>
                    <Text render={<p />} className="text-small text-subdued">
                        {capture.host === null
                            ? 'Recording'
                            : `Recording on ${capture.host}`}
                    </Text>
                    <Text render={<p />} className="text-small text-subdued">
                        Do the thing that looks wrong, then stop. Encore keeps
                        the last 10 seconds.
                    </Text>
                </>
            ) : isHidden ? (
                <HiddenTab />
            ) : (
                <>
                    <Button
                        // With a capture to look at, a new one is the second choice.
                        variant={hasCapture ? 'secondary' : 'primary'}
                        tone={hasCapture ? 'neutral' : 'accent'}
                        loading={record.isPending}
                        disabled={activeTab?.id === undefined}
                        onClick={startRecording}
                    >
                        Record
                    </Button>
                    <ShortcutHint />
                    {!hasCapture && <FirstSteps />}
                </>
            )}
        </div>
    );
}

function HiddenTab() {
    const shortcut = useCaptureShortcut();
    const reach = shortcut
        ? `Select Encore in the toolbar or press ${shortcut} on the page to record it.`
        : 'Select Encore in the toolbar to record it.';
    return (
        <Text render={<p />} className="text-small text-subdued">
            {`Encore can't reach this tab yet. ${reach}`}
        </Text>
    );
}

function ShortcutHint() {
    const shortcut = useCaptureShortcut();
    if (shortcut === undefined) return null;
    return (
        <Text render={<p />} className="text-small text-subdued">
            {shortcut === null ? (
                <Link href="/settings" underline="always">
                    Set a shortcut
                </Link>
            ) : (
                `Or press ${shortcut} on the page`
            )}
        </Text>
    );
}

function FirstSteps() {
    return (
        <ol
            aria-label="How to capture a bug"
            className="flex list-inside list-decimal flex-col gap-1 text-small text-subdued"
        >
            <Text render={<li />}>Open the page with the bug and record.</Text>
            <Text render={<li />}>
                Do the thing that looks wrong, like closing a menu.
            </Text>
            <Text render={<li />}>
                Stop, then step through what changed, frame by frame.
            </Text>
        </ol>
    );
}
