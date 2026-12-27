import type { Finding, Marker } from '@encore/capture/changes';
import { describeFinding } from '@encore/capture/report';
import type { Session } from '@encore/capture/session';
import { WarningIcon } from '@encore/icons';
import Card from '@encore/ui/Card';
import Text from '@encore/ui/Text';

import { findFindingFrame } from './findFrame';
import { formatOffset } from './format';

type FindingListProps = {
    session: Session;
    findings: readonly Finding[];
    markers: readonly Marker[];
    onFrameChange: (frame: number) => void;
};

/** What Encore found in a capture. A press on a finding moves the timeline to it. */
export default function FindingList({
    session,
    findings,
    markers,
    onFrameChange,
}: FindingListProps) {
    if (findings.length === 0) {
        return (
            <Text render={<p />} className="text-small text-subdued">
                {markers.length > 0
                    ? 'No jump and no brief overflow. Step through the changes to check them yourself.'
                    : 'Nothing that Encore tracks changed. Capture again, and do the thing that looks wrong.'}
            </Text>
        );
    }
    return (
        <ul aria-label="Findings" className="flex flex-col gap-2">
            {findings.map((finding, index) => {
                const frame = findFindingFrame(markers, finding);
                return (
                    <li key={index}>
                        <Card
                            render={
                                <button
                                    type="button"
                                    onClick={() => onFrameChange(frame)}
                                />
                            }
                            className="flex w-full items-start gap-2"
                        >
                            <WarningIcon
                                aria-hidden
                                className="mt-0.5 size-4 shrink-0 text-warning"
                            />
                            <span className="flex min-w-0 flex-1 flex-col">
                                <Text className="font-bold wrap-anywhere">
                                    {describeFinding(session, finding)}
                                </Text>
                                <Text className="text-small text-subdued">
                                    {`At ${formatOffset(session.frames[frame]?.time ?? 0)}`}
                                </Text>
                            </span>
                        </Card>
                    </li>
                );
            })}
        </ul>
    );
}
