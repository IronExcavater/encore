import { writeReport } from '@encore/capture/report';
import type { Session } from '@encore/capture/session';
import Button from '@encore/ui/Button';
import Text from '@encore/ui/Text';
import TextField from '@encore/ui/TextField';
import { useToast } from '@encore/ui/ToastProvider';

export type ReportTabProps = {
    session: Session;
    /** The first capture, which the report compares with `session`. */
    before: Session | undefined;
    /** What the person expected to see. */
    expected: string;
    onExpectedChange: (expected: string) => void;
};

/** The capture as a markdown report, with a line for what the person expected, to copy into an issue. */
export default function ReportTab({
    session,
    before,
    expected,
    onExpectedChange,
}: ReportTabProps) {
    const toast = useToast();
    const report = writeReport(session, { expected, before });

    const copyReport = async () => {
        try {
            await navigator.clipboard.writeText(report);
            toast.add({ title: 'Report copied', tone: 'positive' });
        } catch (error) {
            toast.add({
                title: "The browser didn't copy the report",
                description: error instanceof Error ? error.message : undefined,
                tone: 'negative',
            });
        }
    };

    return (
        <div className="flex flex-col items-start gap-3">
            <TextField
                className="w-full"
                label="Expected behaviour"
                value={expected}
                onChange={(event) => onExpectedChange(event.target.value)}
            />
            <Text
                render={<pre />}
                className="w-full rounded-medium bg-raised p-3 font-mono text-small wrap-anywhere whitespace-pre-wrap"
            >
                {report}
            </Text>
            <Button onClick={() => void copyReport()}>Copy report</Button>
        </div>
    );
}
