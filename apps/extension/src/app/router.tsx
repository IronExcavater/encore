import { createHashRouter } from 'react-router';

import CapturePage from '@/features/capture/CapturePage';
import InspectPage from '@/features/inspect/InspectPage';
import SettingsPage from '@/features/settings/SettingsPage';

import RouteErrorPage from './errors/RouteErrorPage';
import type { AppRouteHandle } from './resize/types';
import AppShell from './shell/AppShell';
import SurfaceHome from './surface/SurfaceHome';

const router = createHashRouter([
    {
        id: 'app',
        path: '/',
        element: <AppShell />,
        errorElement: <RouteErrorPage />,
        children: [
            {
                index: true,
                element: <SurfaceHome />,
            },
            {
                path: 'capture',
                element: <CapturePage />,
                handle: {
                    layout: { bar: 'preserve' },
                } satisfies AppRouteHandle,
            },
            {
                path: 'inspect',
                element: <InspectPage />,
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
