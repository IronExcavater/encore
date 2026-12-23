import type { ReactNode } from 'react';
import { fn } from 'storybook/test';

import type { Session } from '@encore/capture/session';

import AppProviders from '@/app/providers';
import type { Surface } from '@/app/surface/types';
import type { CaptureService } from '@/features/capture/captureService';
import { captureItem, readCapture } from '@/storage/capture';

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

/** Stores a stopped capture, and answers like the background: a rename and a discard change what the store holds. */
export async function pretendCapture(
    sessions: Session[],
    answers: Partial<CaptureService> = {}
): Promise<void> {
    setBackground({
        outline: fn(async () => undefined),
        discard: () => captureItem.removeValue(),
        rename: async (session, target, name) => {
            const state = readCapture(await captureItem.getValue());
            const entry = state.sessions[session]?.targets[target];
            if (entry !== undefined) entry.name = name;
            await captureItem.setValue(state);
        },
        ...answers,
    });
    await captureItem.setValue({
        status: 'idle',
        tabId: 1,
        host: 'localhost:6006',
        sessions,
        error: null,
    });
}
