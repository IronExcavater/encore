import type { Session } from '@encore/capture/session';
import Text from '@encore/ui/Text';

import { describeEvent } from './format';

export type EventsTabProps = {
    session: Session;
};

/** The pointer and key events of a capture, in order. */
export default function EventsTab({ session }: EventsTabProps) {
    if (session.events.length === 0) {
        return (
            <Text render={<p />} className="text-small text-subdued">
                No pointer or key events.
            </Text>
        );
    }
    return (
        <ol className="flex flex-col gap-1">
            {session.events.map((event, index) => (
                <Text key={index} render={<li />} className="text-small">
                    {describeEvent(event, session)}
                </Text>
            ))}
        </ol>
    );
}
