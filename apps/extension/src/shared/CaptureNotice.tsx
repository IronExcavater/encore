import Notice from '@encore/ui/Notice';

import useCapture from '@/storage/useCapture';

import { AppError } from './AppError';
import { captureProxy } from './captureProxy';
import { describeError } from './describeError';

/** A call to the background, like a mutation, that can fail. */
export type CaptureCall = { error: Error | null; reset: () => void };

type CaptureNoticeProps = {
    /** The page's own calls, whose errors show after the error of the capture. */
    calls: readonly CaptureCall[];
};

/** Why the last capture or call failed, until a person dismisses it. */
export default function CaptureNotice({ calls }: CaptureNoticeProps) {
    const capture = useCapture();
    const failure =
        capture.error ?? calls.find((call) => call.error !== null)?.error;
    if (failure === undefined || failure === null) return null;
    const { title, detail } = describeError(AppError.from(failure));

    const dismiss = () => {
        for (const call of calls) call.reset();
        if (capture.error !== null)
            void captureProxy.dismissError().catch(console.error);
    };

    return (
        <Notice tone="negative" detail={detail} onDismiss={dismiss}>
            {title}
        </Notice>
    );
}
