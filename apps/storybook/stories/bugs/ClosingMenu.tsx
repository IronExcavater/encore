import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Ellipsis } from '@encore/icons';
import Button from '@encore/ui/Button';
import Switch from '@encore/ui/Switch';
import Text from '@encore/ui/Text';

export type ClosingMenuProps = {
    /** Whether the menu fades out where it was. Broken, it follows its column as it fades out, like #217. */
    fixed?: boolean;
};

/**
 * A fixture of #217: three columns, and a menu that moves a column right. The page puts the menu under its trigger in
 * each frame, as a popup that follows its anchor does.
 */
export default function ClosingMenu({ fixed = false }: ClosingMenuProps) {
    const [columns, setColumns] = useState(['Title', 'Album', 'Added']);
    const [openFor, setOpenFor] = useState<string | null>(null);
    const [closing, setClosing] = useState(false);
    const [hold, setHold] = useState(fixed);
    const triggers = useRef(new Map<string, HTMLButtonElement>());
    const menu = useRef<HTMLDivElement>(null);

    // The page's own loop: each frame it reads the trigger and moves the menu under it, the first time before paint.
    useLayoutEffect(() => {
        if (openFor === null) return;
        let frame = 0;
        const place = () => {
            const box = triggers.current.get(openFor)?.getBoundingClientRect();
            const isHeld = closing && hold;
            if (box && !isHeld) {
                menu.current?.style.setProperty('--menu-left', `${box.left}px`);
                menu.current?.style.setProperty(
                    '--menu-top',
                    `${box.bottom + 4}px`
                );
            }
            frame = requestAnimationFrame(place);
        };
        place();
        return () => cancelAnimationFrame(frame);
    }, [openFor, closing, hold]);

    // The menu leaves the page when its fade ends, at once with reduced motion.
    useEffect(() => {
        if (!closing) return;
        let cancelled = false;
        const fades = menu.current?.getAnimations() ?? [];
        void Promise.all(fades.map((fade) => fade.finished))
            .then(() => {
                if (cancelled) return;
                setOpenFor(null);
                setClosing(false);
            })
            .catch(console.error);
        return () => {
            cancelled = true;
        };
    }, [closing]);

    const moveRight = () => {
        if (openFor === null) return;
        const index = columns.indexOf(openFor);
        const next = [...columns];
        next.splice(index, 1);
        next.splice(index + 1, 0, openFor);
        setColumns(next);
        setClosing(true);
    };
    const isLast =
        openFor !== null && columns.indexOf(openFor) === columns.length - 1;

    return (
        <div className="flex flex-col gap-4 p-4">
            <div className="flex">
                {columns.map((column) => (
                    <div
                        key={column}
                        className="flex w-[90px] items-center gap-1"
                    >
                        <Text className="font-bold">{column}</Text>
                        <Button
                            ref={(element) => {
                                if (element)
                                    triggers.current.set(column, element);
                                else triggers.current.delete(column);
                            }}
                            className="column-options"
                            size="small"
                            variant="tertiary"
                            icon={<Ellipsis aria-hidden />}
                            aria-label={`${column} options`}
                            onClick={() => setOpenFor(column)}
                        />
                    </div>
                ))}
            </div>
            {openFor !== null && (
                <div
                    ref={menu}
                    role="dialog"
                    aria-label="Column menu"
                    data-closing={closing || undefined}
                    className="column-menu fixed top-(--menu-top) left-(--menu-left) flex flex-col gap-2 rounded-medium bg-raised p-2 transition-opacity duration-fast data-closing:opacity-0"
                >
                    <Button
                        className="move-right"
                        disabled={isLast || closing}
                        onClick={moveRight}
                    >
                        Move right
                    </Button>
                    <Switch
                        label="Hold the place while closing"
                        checked={hold}
                        onCheckedChange={setHold}
                    />
                </div>
            )}
        </div>
    );
}
