import {
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
} from '@encore/icons';
import type { Marker } from '@encore/capture/changes';
import type { Session } from '@encore/capture/session';
import Button from '@encore/ui/Button';
import { useShortcut } from '@encore/ui/ShortcutScope';
import Slider from '@encore/ui/Slider';
import Text from '@encore/ui/Text';
import Tooltip from '@encore/ui/Tooltip';

import { formatOffset } from './format';
import { stepFrame, type FrameStep } from './stepFrame';

const STEPS = [
    { step: 'previous-change', label: 'Previous change', icon: ChevronsLeft },
    { step: 'previous-frame', label: 'Previous frame', icon: ChevronLeft },
    { step: 'next-frame', label: 'Next frame', icon: ChevronRight },
    { step: 'next-change', label: 'Next change', icon: ChevronsRight },
] as const;

export type TimelineProps = {
    session: Session;
    markers: readonly Marker[];
    frame: number;
    onFrameChange: (frame: number) => void;
};

/** The frame cursor of a capture: a slider with a mark at each change, and buttons and keys that step it. */
export default function Timeline({
    session,
    markers,
    frame,
    onFrameChange,
}: TimelineProps) {
    const count = session.frames.length;
    const move = (step: FrameStep) =>
        onFrameChange(stepFrame(markers, count, frame, step));
    const timeOf = (index: number) =>
        formatOffset(session.frames[index]?.time ?? 0);
    // The slider takes the arrow keys while it has focus, so these work everywhere else on the page.
    useShortcut('arrowleft', () => move('previous-frame'));
    useShortcut('arrowright', () => move('next-frame'));
    useShortcut('shift+arrowleft', () => move('previous-change'));
    useShortcut('shift+arrowright', () => move('next-change'));

    return (
        <div className="flex flex-col gap-2">
            <Slider
                thumbLabels={['Frame']}
                min={0}
                max={Math.max(count - 1, 0)}
                value={frame}
                onValueChange={(value) => {
                    if (typeof value === 'number') onFrameChange(value);
                }}
                marks={[...new Set(markers.map((marker) => marker.frame))]}
                formatValue={(value) =>
                    `Frame ${value + 1} of ${count}, ${timeOf(value)}`
                }
            />
            <div className="flex items-center gap-1">
                {STEPS.map(({ step, label, icon: Icon }) => (
                    <Tooltip key={step}>
                        <Button
                            variant="tertiary"
                            size="small"
                            icon={<Icon aria-hidden />}
                            aria-label={label}
                            onClick={() => move(step)}
                        />
                    </Tooltip>
                ))}
                <Text render={<p />} className="ml-auto text-small">
                    {`Frame ${frame + 1} / ${count} · ${timeOf(frame)}`}
                </Text>
            </div>
        </div>
    );
}
