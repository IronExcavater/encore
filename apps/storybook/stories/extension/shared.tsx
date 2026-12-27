import type { ReactNode } from 'react';
import { fn } from 'storybook/test';

import type { Session } from '@encore/capture/session';

import AppProviders from '@/app/providers';
import type { Surface } from '@/app/surface/types';
import type { CaptureService } from '@/features/capture/captureService';
import { captureItem, readCapture, type CaptureState } from '@/storage/capture';

import { setBackground } from './background';

type AppFrameProps = {
    surface: Surface;
    children: ReactNode;
};

/** The app's providers around a part of the extension, at the width of a narrow side panel. */
export function AppFrame({ surface, children }: AppFrameProps) {
    return (
        <AppProviders surface={surface}>
            <div className="w-90">{children}</div>
        </AppProviders>
    );
}

async function changeCapture(
    change: (state: CaptureState) => CaptureState
): Promise<void> {
    await captureItem.setValue(
        change(readCapture(await captureItem.getValue()))
    );
}

type PretendOptions = Partial<CaptureService> & {
    /** What a capture records until Stop. */
    next?: Session;
    /** What the store holds besides the sessions, like the error of a failed start. */
    state?: Partial<CaptureState>;
};

/** Stores a stopped capture, and answers like the background, so a step changes what the store holds. */
export async function pretendCapture(
    sessions: Session[],
    { next, state: stored, ...answers }: PretendOptions = {}
): Promise<void> {
    setBackground({
        outline: fn(async () => undefined),
        discard: () => captureItem.removeValue(),
        dismissError: () =>
            changeCapture((state) => ({ ...state, error: null })),
        rename: (session, target, name) =>
            changeCapture((state) => {
                const entry = state.sessions[session]?.targets[target];
                if (entry !== undefined) entry.name = name;
                return state;
            }),
        start: () =>
            changeCapture((state) => ({ ...state, status: 'recording' })),
        pick: () => changeCapture((state) => ({ ...state, status: 'picking' })),
        captureAgain: () =>
            changeCapture((state) => ({ ...state, status: 'recording' })),
        stop: () =>
            changeCapture((state) => ({
                ...state,
                status: 'idle',
                sessions:
                    next && state.status === 'recording'
                        ? [...state.sessions, next]
                        : state.sessions,
            })),
        ...answers,
    });
    await captureItem.setValue({
        status: 'idle',
        tabId: 1,
        host: 'localhost:6006',
        sessions,
        error: null,
        ...stored,
    });
}
