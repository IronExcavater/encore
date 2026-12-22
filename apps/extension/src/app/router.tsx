import { Navigate, createHashRouter } from 'react-router';

import CapturePage from '@/features/capture/CapturePage';
import SettingsPage from '@/features/settings/SettingsPage';

import RouteErrorPage from './errors/RouteErrorPage';
import type { AppRouteHandle } from './resize/types';
import AppShell from './shell/AppShell';

const router = createHashRouter([
    {
        id: 'app',
        path: '/',
        element: <AppShell />,
        errorElement: <RouteErrorPage />,
        children: [
            {
                index: true,
                element: <Navigate to="/capture" replace />,
            },
            {
                path: 'capture',
                element: <CapturePage />,
                handle: {
                    layout: { bar: 'preserve' },
                } satisfies AppRouteHandle,
            },
            {
                path: 'settings',
                element: <SettingsPage />,
                handle: {
                    layout: { bar: 'preserve' },
                } satisfies AppRouteHandle,
            },
        ],
    },
]);

export default router;
