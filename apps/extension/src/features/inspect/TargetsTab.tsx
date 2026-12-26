import { useMutation } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';

import type { Session, TargetSample } from '@encore/capture/session';
import Button from '@encore/ui/Button';
import Form from '@encore/ui/Form';
import MenuRow from '@encore/ui/MenuRow';
import Popover from '@encore/ui/Popover';
import Table, { type TableColumn } from '@encore/ui/Table';
import TextField from '@encore/ui/TextField';

import { AppError } from '@/shared/AppError';
import { captureProxy } from '@/shared/captureProxy';
import { describeError } from '@/shared/describeError';

import { formatCell } from './format';
import { readRows, type TargetRow } from './readRows';

type Field = keyof TargetSample;

// Each number of a box, with the decimals that it shows.
const FIELDS = [
    { field: 'x', header: 'x', digits: 1 },
    { field: 'y', header: 'y', digits: 1 },
    { field: 'width', header: 'Width', digits: 1 },
    { field: 'height', header: 'Height', digits: 1 },
    { field: 'opacity', header: 'Opacity', digits: 2 },
] as const satisfies readonly {
    field: Field;
    header: string;
    digits: number;
}[];

type RenameInput = { target: number; name: string };

export type TargetsTabProps = {
    session: Session;
    /** The index of the session in the capture's list, which `rename` needs. */
    sessionIndex: number;
    frame: number;
};

/** Each target's box in a frame, with how far it changed since the frame before. */
export default function TargetsTab({
    session,
    sessionIndex,
    frame,
}: TargetsTabProps) {
    const [renaming, setRenaming] = useState<number | null>(null);
    const rename = useMutation({
        mutationFn: ({ target, name }: RenameInput) =>
            captureProxy.rename(sessionIndex, target, name),
        onSuccess: () => setRenaming(null),
    });
    const failure =
        rename.error === null
            ? null
            : describeError(AppError.from(rename.error));

    const saveName = (event: SubmitEvent<HTMLFormElement>, target: number) => {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get('name');
        if (typeof name !== 'string') return;
        rename.mutate({ target, name });
    };
    const openRename = (target: number, open: boolean) => {
        rename.reset();
        setRenaming(open ? target : null);
    };

    const nameColumn: TableColumn<TargetRow> = {
        id: 'target',
        header: 'Target',
        value: (row) => row.name,
        rowHeader: true,
        width: 136,
        cell: (row) => (
            <Popover
                open={renaming === row.index}
                onOpenChange={(open) => openRename(row.index, open)}
                trigger={
                    <Button variant="tertiary" size="small">
                        {row.name}
                    </Button>
                }
                aria-label={`Rename ${row.name}`}
            >
                <Form
                    className="flex items-end gap-2"
                    error={failure?.title}
                    errorDetail={failure?.detail}
                    onSubmit={(event) => saveName(event, row.index)}
                >
                    <TextField
                        label="Name"
                        name="name"
                        defaultValue={row.name}
                        placeholder={session.targets[row.index]?.identifier}
                    />
                    <Button type="submit" loading={rename.isPending}>
                        Save
                    </Button>
                </Form>
            </Popover>
        ),
    };
    const numberColumns = FIELDS.map(
        ({ field, header, digits }): TableColumn<TargetRow> => ({
            id: field,
            header,
            align: 'end',
            width: 112,
            value: (row) => row.sample?.[field] ?? null,
            cell: (row) =>
                row.sample === null
                    ? 'None'
                    : formatCell(
                          row.sample[field],
                          row.delta?.[field] ?? null,
                          digits
                      ),
        })
    );

    return (
        <Table
            aria-label="Targets"
            size="small"
            rows={readRows(session, frame)}
            columns={[nameColumn, ...numberColumns]}
            getRowKey={(row) => String(row.index)}
            getRowLabel={(row) => row.name}
            // The panel is narrow, so the name stays in view while the numbers scroll.
            defaultView={{ pinned: { start: ['target'] } }}
            renderRowMenu={(row) => (
                <MenuRow onClick={() => openRename(row.index, true)}>
                    Rename
                </MenuRow>
            )}
        />
    );
}
