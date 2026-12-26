import { useMemo } from 'react';

import { captureItem, readCapture, type CaptureState } from '@/storage/capture';
import useStorageState from '@/storage/useStorageState';

/** The capture state that the background writes. Until the store answers, `isLoaded` is false and nothing is captured. */
export default function useCapture(): CaptureState & { isLoaded: boolean } {
    const [value, , isLoaded] = useStorageState(captureItem, null);
    // A session holds hundreds of frames, so it parses again only when the stored value changes.
    const state = useMemo(() => readCapture(value), [value]);
    return { ...state, isLoaded };
}
