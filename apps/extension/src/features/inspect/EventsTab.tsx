import type { Session } from '@encore/capture/session';
import Button from '@encore/ui/Button';
import Text from '@encore/ui/Text';

import { findTimeFrame } from './findFrame';
import { describeEvent } from './format';

export type EventsTabProps = {
    session: Session;
    onFrameChange: (frame: number) => void;
};

/** The pointer and key events of a capture, in order. A press on one moves the timeline to it. */
export default function EventsTab({ session, onFrameChange }: EventsTabProps) {
    if (session.events.length === 0) {
        return (
            <Text render={<p />} className="text-small text-subdued">
                No pointer or key events.
            </Text>
        );
    }
    return (
        <ol className="-mx-2 flex flex-col items-start">
            {session.events.map((event, index) => (
                <li key={index} className="max-w-full">
                    <Button
                        variant="tertiary"
                        size="small"
                        className="max-w-full"
                        onClick={() =>
                            onFrameChange(findTimeFrame(session, event.time))
                        }
                    >
                        {describeEvent(event, session)}
                    </Button>
                </li>
            ))}
        </ol>
    );
}
