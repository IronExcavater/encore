import { useMutation } from '@tanstack/react-query';

import Button from '@encore/ui/Button';
import Notice from '@encore/ui/Notice';
import Text from '@encore/ui/Text';

import { AppError } from '@/shared/AppError';
import { describeError } from '@/shared/describeError';

import { captureProxy } from './captureProxy';
import { describeCapture } from './describeCapture';
import { requestSite } from './requestSite';
import useActiveTab from './useActiveTab';
import useCapture from './useCapture';
import useCaptureShortcut from './useCaptureShortcut';

type RecordInput = { tabId: number; allowed: Promise<boolean> };

// Only a site on the web can be allowed, so the browser's own pages get no request.
function toSite(url: string | undefined): string | null {
    if (url === undefined || !/^https?:/.test(url)) return null;
    return new URL(url).origin;
}

/** The popup's page, where a person starts and stops a capture. */
export default function CapturePage() {
    const capture = useCapture();
    const shortcut = useCaptureShortcut();
    // The tab loads with the page, so a click can ask for the site before any await.
    const activeTab = useActiveTab();
    const record = useMutation({
        mutationFn: async ({ tabId, allowed }: RecordInput) => {
            // A refusal still records the tab through activeTab.
            await allowed.catch((error: unknown) => {
                console.error(error);
                return false;
            });
            await captureProxy.start(tabId);
        },
    });
    const stop = useMutation({ mutationFn: () => captureProxy.stop() });
    const discard = useMutation({ mutationFn: () => captureProxy.discard() });

    const startRecording = () => {
        if (activeTab?.id === undefined) return;
        const site = toSite(activeTab.url);
        const allowed =
            site === null ? Promise.resolve(false) : requestSite(site);
        record.mutate({ tabId: activeTab.id, allowed });
    };

    const failure =
        capture.error ?? record.error ?? stop.error ?? discard.error;
    const error =
        failure === null ? null : describeError(AppError.from(failure));
    const last = capture.sessions.at(-1);
    const isRecording = capture.status === 'recording';
    const hint =
        shortcut === null
            ? "Set a shortcut in the browser's extension settings"
            : `Or press ${shortcut} on the page`;
    // A click in a side panel grants no access, so Encore can't see a tab that no gesture or allowed site opened.
    const isHidden = activeTab !== null && activeTab.url === undefined;
    const reach =
        shortcut === null
            ? 'Select Encore in the toolbar to record it.'
            : `Select Encore in the toolbar or press ${shortcut} on the page to record it.`;

    return (
        <div className="flex flex-col gap-3 p-4">
            <Text render={<h1 />} className="text-large font-bold">
                Capture
            </Text>
            {error && (
                <Notice tone="negative" detail={error.detail}>
                    {error.title}
                </Notice>
            )}
            {isRecording ? (
                <div className="flex flex-col items-start gap-1">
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
                </div>
            ) : isHidden ? (
                <Text render={<p />} className="text-small text-subdued">
                    {`Encore can't reach this tab yet. ${reach}`}
                </Text>
            ) : (
                <div className="flex flex-col items-start gap-1">
                    <Button
                        variant="primary"
                        tone="accent"
                        loading={record.isPending}
                        disabled={activeTab?.id === undefined}
                        onClick={startRecording}
                    >
                        Record
                    </Button>
                    <Text render={<p />} className="text-small text-subdued">
                        {hint}
                    </Text>
                </div>
            )}
            {!isRecording && last && (
                <div className="flex items-center justify-between gap-2">
                    <Text render={<p />}>
                        {describeCapture(last, capture.sessions.length)}
                    </Text>
                    <Button
                        loading={discard.isPending}
                        onClick={() => discard.mutate()}
                    >
                        Discard
                    </Button>
                </div>
            )}
        </div>
    );
}
