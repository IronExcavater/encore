import Text from '@encore/ui/Text';

/** The popup's page, where a person starts and stops a capture. */
export default function CapturePage() {
    return (
        <div className="flex flex-col gap-2 p-4">
            <Text render={<h1 />} className="text-large font-bold">
                Capture
            </Text>
        </div>
    );
}
