import { useMutation } from '@tanstack/react-query';

import Button from '@encore/ui/Button';
import Text from '@encore/ui/Text';

import { requestInspect } from '@/features/inspect/inspectRequest';
import { openPanel } from '@/features/inspect/openPanel';
import useCapture from '@/storage/useCapture';
import { captureProxy } from '@/shared/captureProxy';
import { describeCapture } from '@/shared/describeCapture';
import RecordControls from '@/shared/RecordControls';
import useActiveTab from '@/shared/useActiveTab';

/** The popup's page, where a person starts and stops a capture, and opens the last one in the inspector. */
export default function CapturePage() {
    const capture = useCapture();
    const activeTab = useActiveTab();
    const discard = useMutation({ mutationFn: () => captureProxy.discard() });
    const inspect = useMutation({
        mutationFn: (opened: Promise<void>) => opened,
    });

    // A browser opens a panel only during the click, so the call comes before any await.
    const openInspector = () => {
        if (activeTab === null) return;
        inspect.mutate(openPanel(activeTab.windowId));
        requestInspect(activeTab.windowId);
    };

    const last = capture.sessions.at(-1);

    return (
        <div className="flex flex-col gap-4 p-4">
            <Text render={<h1 />} className="text-large font-bold">
                Capture
            </Text>
            {capture.status === 'idle' && last && (
                <div className="flex flex-col gap-2">
                    <Text render={<p />}>
                        {describeCapture(last, capture.sessions.length)}
                    </Text>
                    <div className="flex gap-2">
                        <Button
                            variant="primary"
                            tone="accent"
                            disabled={activeTab === null}
                            onClick={openInspector}
                        >
                            Inspect
                        </Button>
                        <Button
                            variant="tertiary"
                            loading={discard.isPending}
                            onClick={() => discard.mutate()}
                        >
                            Discard
                        </Button>
                    </div>
                </div>
            )}
            {/* The controls would show the first steps for a moment before the last capture loads. */}
            {capture.isLoaded && <RecordControls calls={[discard, inspect]} />}
        </div>
    );
}
