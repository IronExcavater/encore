import Button from '@encore/ui/Button';
import Text from '@encore/ui/Text';

type RecordingStatusProps = {
    /** The host of the tab that records, like `example.com`. */
    host: string | null;
    /** Whether the capture is about to stop. */
    loading: boolean;
    onStop: () => void;
};

/** The Stop button of a capture that runs, and the site it runs on. */
export default function RecordingStatus({
    host,
    loading,
    onStop,
}: RecordingStatusProps) {
    return (
        <div className="flex flex-col items-start gap-1">
            <Button
                variant="primary"
                tone="negative"
                loading={loading}
                onClick={onStop}
            >
                Stop
            </Button>
            <Text render={<p />} className="text-small text-subdued">
                {host === null ? 'Recording' : `Recording on ${host}`}
            </Text>
        </div>
    );
}
