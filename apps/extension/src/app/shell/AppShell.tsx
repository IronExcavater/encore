import { Outlet, useNavigate } from 'react-router';
import clsx from 'clsx';

import ResizeBox from '@encore/ui/ResizeBox';
import ScrollArea from '@encore/ui/ScrollArea';
import TextProvider from '@encore/ui/TextProvider';
import TooltipProvider from '@encore/ui/TooltipProvider';

import { popupSizeItem } from '@/storage/popup';
import useStorageState from '@/storage/useStorageState';

import useResize from '../resize/useResize';
import { useSurface } from '../surface/SurfaceProvider';
import AppBar from './AppBar';

const MAX_POPUP_SIZE = { width: 800, height: 600 };
const MIN_POPUP_SIZE = { width: 320, height: 200 };

// The app uses a hash router, so a link that opens in a new tab needs the route after a hash.
function toHashHref(to: string) {
    return `#${to}`;
}

export default function AppShell() {
    const surface = useSurface();
    const resize = useResize();
    const navigate = useNavigate();
    const [savedSize, setSavedSize] = useStorageState(
        popupSizeItem,
        resize.popup
    );

    const content = (
        <TextProvider navigate={navigate} resolveHref={toHashHref}>
            {/* One provider groups every tooltip, so the next one along a row opens at once. */}
            <TooltipProvider>
                <div
                    className={clsx(
                        'flex h-full min-h-0 flex-col',
                        surface === 'popup' && 'overflow-hidden'
                    )}
                >
                    <AppBar policy={resize.bar} />
                    <main className="flex min-h-0 flex-1 flex-col">
                        <ScrollArea
                            className="flex-1"
                            aria-label="Page content"
                        >
                            <Outlet />
                        </ScrollArea>
                    </main>
                </div>
            </TooltipProvider>
        </TextProvider>
    );

    if (surface !== 'popup') return content;

    return (
        // The popup window takes the size that the box draws, so content that holds the box out never overflows it.
        <ResizeBox
            value={savedSize}
            minSize={MIN_POPUP_SIZE}
            maxSize={MAX_POPUP_SIZE}
            edges={['left', 'bottom']}
            // Storage saves the size once when a resize ends, not on each pointer move.
            onValueCommitted={setSavedSize}
        >
            {content}
        </ResizeBox>
    );
}
