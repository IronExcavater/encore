import { useState, type ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';

import ToastProvider from '@encore/ui/ToastProvider';

import AppErrorBoundary from './errors/AppErrorBoundary';
import { createQueryClient } from './queryClient';
import SurfaceProvider from './surface/SurfaceProvider';
import type { Surface } from './surface/types';

type AppProvidersProps = {
    surface: Surface;
    children: ReactNode;
};

export default function AppProviders({ surface, children }: AppProvidersProps) {
    // The client keeps the cache, so it lives as long as the app.
    const [queryClient] = useState(createQueryClient);

    return (
        <QueryClientProvider client={queryClient}>
            <SurfaceProvider surface={surface}>
                <ToastProvider>
                    <AppErrorBoundary>{children}</AppErrorBoundary>
                </ToastProvider>
            </SurfaceProvider>
        </QueryClientProvider>
    );
}
