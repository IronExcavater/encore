import { useLayoutEffect, useRef, useState } from 'react';

import Button from '@encore/ui/Button';
import Text from '@encore/ui/Text';

// How far the panel reaches past the viewport in each frame after it opens, as measured in #207.
const FLASH = [8, 8, 4, 0];

export type ScrollbarFlashProps = {
    /** Whether the panel always fits. Broken, it makes the page scroll for three frames as it opens, like #207. */
    fixed?: boolean;
};

/** A fixture of #207: a panel that opens under its button, and fills the rest of the viewport. */
export default function ScrollbarFlash({ fixed = false }: ScrollbarFlashProps) {
    const [open, setOpen] = useState(false);
    const page = useRef<HTMLDivElement>(null);

    // Each step runs before a paint, so a person and the recorder see every one of them.
    useLayoutEffect(() => {
        if (!open || fixed) return;
        let step = 0;
        let frame = 0;
        const grow = () => {
            const extra = FLASH[step++];
            if (extra === undefined) return;
            page.current?.style.setProperty('--page-extra', `${extra}px`);
            frame = requestAnimationFrame(grow);
        };
        frame = requestAnimationFrame(grow);
        return () => cancelAnimationFrame(frame);
    }, [open, fixed]);

    return (
        <div
            ref={page}
            className="absolute inset-x-0 top-0 flex h-[calc(100vh+var(--page-extra,0px))] flex-col items-start gap-4 p-4"
        >
            <Button
                className="open-panel"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
            >
                {open ? 'Close panel' : 'Open panel'}
            </Button>
            {open && (
                <div className="flex-1 self-stretch rounded-medium bg-raised p-4">
                    <Text>The panel fills the page under its button.</Text>
                </div>
            )}
        </div>
    );
}
