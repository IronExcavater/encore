import clsx from 'clsx';

import type { Session, TargetSample } from '@encore/capture/session';
import Text from '@encore/ui/Text';

import { formatChange, formatValue } from './format';
import { readRows, type TargetRow } from './readRows';
import RenameButton from './RenameButton';

// Each number of a box in reading order, down the columns. A full word would not fit three columns of a narrow panel.
const FIELDS = [
    { field: 'x', label: 'x', digits: 1 },
    { field: 'y', label: 'y', digits: 1 },
    { field: 'width', label: 'w', digits: 1 },
    { field: 'height', label: 'h', digits: 1 },
    { field: 'opacity', label: 'opacity', digits: 2 },
] as const satisfies readonly {
    field: keyof TargetSample;
    label: string;
    digits: number;
}[];

export type TargetsTabProps = {
    session: Session;
    /** The index of the session in the capture's list, which `rename` needs. */
    sessionIndex: number;
    frame: number;
};

/** Each target's box in a frame, with how far it changed since the frame before, and what the page did. */
export default function TargetsTab({
    session,
    sessionIndex,
    frame,
}: TargetsTabProps) {
    const current = session.frames[frame];
    const { x = 0, y = 0 } = current?.overflow ?? {};
    // The line stays for every frame of a capture that overflows, so nothing moves as a person steps.
    const hasOverflow = session.frames.some(
        ({ overflow }) => overflow.x > 0 || overflow.y > 0
    );

    return (
        <div className="flex flex-col gap-2">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-small">
                <Text render={<dt />} className="text-subdued">
                    Focus
                </Text>
                <Text render={<dd />} className="truncate">
                    {current?.focus ?? 'None'}
                </Text>
                {hasOverflow && (
                    <>
                        <Text render={<dt />} className="text-subdued">
                            Overflow
                        </Text>
                        <Text
                            render={<dd />}
                            className={clsx((x > 0 || y > 0) && 'font-bold')}
                        >
                            {`${x} px across, ${y} px down`}
                        </Text>
                    </>
                )}
            </dl>
            {session.targets.length === 0 ? (
                <Text render={<p />} className="text-small text-subdued">
                    No targets. Encore tracks what you press and the popups that
                    open.
                </Text>
            ) : (
                <ul aria-label="Targets" className="divide-y divide-faint">
                    {readRows(session, frame).map((row) => (
                        <TargetItem
                            key={row.index}
                            row={row}
                            session={session}
                            sessionIndex={sessionIndex}
                        />
                    ))}
                </ul>
            )}
        </div>
    );
}

type TargetItemProps = {
    row: TargetRow;
    session: Session;
    sessionIndex: number;
};

function TargetItem({ row, session, sessionIndex }: TargetItemProps) {
    const { sample, delta, index } = row;
    const target = session.targets[index];

    return (
        <li aria-label={row.name} className="flex flex-col gap-1 py-2">
            <div className="flex items-center justify-between gap-2">
                <Text className="truncate font-bold">{row.name}</Text>
                {target && (
                    <RenameButton
                        target={target}
                        sessionIndex={sessionIndex}
                        index={index}
                    />
                )}
            </div>
            {sample === null ? (
                // Two lines keep the height of the numbers, so the list holds still as a person steps.
                <Text render={<p />} className="h-9 text-small text-subdued">
                    Not on the page
                </Text>
            ) : (
                <dl className="grid h-9 grid-flow-col grid-cols-3 grid-rows-2 gap-x-2 gap-y-1 text-small tabular-nums">
                    {FIELDS.map(({ field, label, digits }) => {
                        const change = formatChange(
                            delta?.[field] ?? null,
                            digits
                        );
                        return (
                            <div key={field} className="flex gap-1">
                                <Text render={<dt />} className="text-subdued">
                                    {label}
                                </Text>
                                <Text render={<dd />}>
                                    {formatValue(sample[field], digits)}
                                    {change !== null && (
                                        <strong className="ms-1 font-bold text-warning">
                                            {change}
                                        </strong>
                                    )}
                                </Text>
                            </div>
                        );
                    })}
                </dl>
            )}
        </li>
    );
}
