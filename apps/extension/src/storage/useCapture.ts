import { useMemo } from 'react';

import { captureItem, readCapture, type CaptureState } from '@/storage/capture';
import useStorageState from '@/storage/useStorageState';

/** The capture state that the background writes. */
export default function useCapture(): CaptureState {
    const [value] = useStorageState(captureItem, null);
    // A session holds hundreds of frames, so it parses again only when the stored value changes.
    return useMemo(() => readCapture(value), [value]);
}
