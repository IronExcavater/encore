import { useState } from 'react';

import type { SessionToast } from '@/shared/sessionToasts';

import type { PermissionsDialogProps } from './PermissionsDialog';
import { toPromptKey } from './promptKey';
import useAuth from './useAuth';

/** The toast that asks for new permissions, and the state of the dialog that its action opens. */
export type PermissionsToast = {
    toast: SessionToast | null;
    dialog: PermissionsDialogProps;
};

/** Gives a toast while the sign-in lacks a permission, with an action that opens the permissions dialog. */
export default function usePermissionsToast(): PermissionsToast {
    const auth = useAuth();
    const [open, setOpen] = useState(false);
    const key = toPromptKey(auth.missingScopes);
    const isMissing = auth.state === 'signed_in' && key !== '';
    const toast: SessionToast | null = isMissing
        ? {
              id: 'permissions',
              key,
              title: 'Encore needs new Spotify permissions',
              action: { label: 'Review', onClick: () => setOpen(true) },
              timeout: 0,
          }
        : null;

    return {
        toast,
        dialog: { open, onOpenChange: setOpen, scopes: auth.missingScopes },
    };
}
