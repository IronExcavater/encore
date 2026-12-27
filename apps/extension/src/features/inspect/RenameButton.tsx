import { useMutation } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';

import { targetName, type Target } from '@encore/capture/session';
import { Pencil } from '@encore/icons';
import Button from '@encore/ui/Button';
import Form from '@encore/ui/Form';
import Popover from '@encore/ui/Popover';
import TextField from '@encore/ui/TextField';
import Tooltip from '@encore/ui/Tooltip';

import { AppError } from '@/shared/AppError';
import { captureProxy } from '@/shared/captureProxy';
import { describeError } from '@/shared/describeError';

type RenameButtonProps = {
    target: Target;
    /** The index of the session in the capture's list, and of the target in the session. */
    sessionIndex: number;
    index: number;
};

/** Gives a target a name that the report uses. An empty name gives it its identifier back. */
export default function RenameButton({
    target,
    sessionIndex,
    index,
}: RenameButtonProps) {
    const [open, setOpen] = useState(false);
    const rename = useMutation({
        mutationFn: (name: string) =>
            captureProxy.rename(sessionIndex, index, name),
        onSuccess: () => setOpen(false),
    });
    const failure =
        rename.error === null
            ? null
            : describeError(AppError.from(rename.error));
    const label = `Rename ${targetName(target)}`;

    const saveName = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get('name');
        if (typeof name === 'string') rename.mutate(name);
    };

    return (
        <Popover
            open={open}
            onOpenChange={(next) => {
                rename.reset();
                setOpen(next);
            }}
            trigger={
                <Tooltip label="Rename">
                    <Button
                        variant="tertiary"
                        size="small"
                        icon={<Pencil aria-hidden />}
                        aria-label={label}
                    />
                </Tooltip>
            }
            aria-label={label}
        >
            <Form
                className="flex items-end gap-2"
                error={failure?.title}
                errorDetail={failure?.detail}
                onSubmit={saveName}
            >
                <TextField
                    label="Name"
                    name="name"
                    defaultValue={targetName(target)}
                    placeholder={target.identifier}
                />
                <Button type="submit" loading={rename.isPending}>
                    Save
                </Button>
            </Form>
        </Popover>
    );
}
