import PermissionsDialog from '@/features/auth/PermissionsDialog';
import usePermissionsToast from '@/features/auth/usePermissionsToast';

import useSessionToasts from './useSessionToasts';

/** The one place that shows the app's own toasts, which features give, and the dialogs that their actions open. */
export default function AppToasts() {
    const permissions = usePermissionsToast();
    useSessionToasts([permissions.toast]);

    return <PermissionsDialog {...permissions.dialog} />;
}
