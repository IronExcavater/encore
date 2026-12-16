import { useState } from 'react';

import { describeError } from '@/shared/describeError';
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
    const scopesKey = toPromptKey(auth.missingScopes);
    const isMissing = auth.state === 'signed_in' && scopesKey !== '';
    // The popup closes for the sign-in window, so a failed sign-in shows the toast again with its error.
    const error = auth.error && describeError(auth.error);
    const toast: SessionToast | null = isMissing
        ? {
              id: 'permissions',
              key: error ? `${scopesKey} ${error.title}` : scopesKey,
              title: 'Encore needs new Spotify permissions',
              ...(error && { description: error.title, tone: 'negative' }),
              action: { label: 'Review', onClick: () => setOpen(true) },
              timeout: 0,
          }
        : null;

    return {
        toast,
        dialog: { open, onOpenChange: setOpen, scopes: auth.missingScopes },
    };
}
