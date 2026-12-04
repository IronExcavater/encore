import type { ReactNode } from 'react';
import { Toast as BaseToast } from '@base-ui/react/toast';

import { ErrorIcon, SuccessIcon, X } from '@encore/icons';

import Button from '../Button/Button';
import Spinner from '../Spinner/Spinner';
import Text from '../Text/Text';

/** What a toast keeps beside Base UI's fields. */
export type ToastData = {
    action?: { label: string; onClick: () => void } | undefined;
};

type ToastProps = {
    toast: BaseToast.Root.ToastObject<ToastData>;
    closeLabel: string;
};

// The title says what happens, so the icon only decorates. A neutral toast has none.
const ICONS: Readonly<Record<string, ReactNode>> = {
    positive: <SuccessIcon />,
    negative: <ErrorIcon />,
    loading: <Spinner />,
};

/** One toast in the stack: an icon, the title and the description, an action and a close button. */
export default function Toast({ toast, closeLabel }: ToastProps) {
    const { close } = BaseToast.useToastManager();
    const icon = toast.type === undefined ? undefined : ICONS[toast.type];
    const action = toast.data?.action;

    return (
        <BaseToast.Root toast={toast} className="toast">
            {/* The content of a toast behind the front one fades, so only its edge shows in the stack. */}
            <BaseToast.Content data-part="content">
                {icon !== undefined && (
                    <span data-part="icon" aria-hidden>
                        {icon}
                    </span>
                )}
                <div data-part="text">
                    <BaseToast.Title render={<Text />} data-part="title" />
                    {toast.description !== undefined && (
                        <BaseToast.Description
                            render={<Text />}
                            data-part="description"
                        />
                    )}
                </div>
                {action !== undefined && (
                    <Button
                        variant="secondary"
                        size="small"
                        onClick={() => {
                            action.onClick();
                            close(toast.id);
                        }}
                    >
                        {action.label}
                    </Button>
                )}
                <BaseToast.Close
                    render={
                        <Button
                            variant="tertiary"
                            size="small"
                            icon={<X />}
                            aria-label={closeLabel}
                        />
                    }
                />
            </BaseToast.Content>
        </BaseToast.Root>
    );
}
