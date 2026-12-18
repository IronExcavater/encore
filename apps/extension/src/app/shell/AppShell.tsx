import { useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import clsx from 'clsx';

import ResizeBox from '@encore/ui/ResizeBox';
import ScrollArea from '@encore/ui/ScrollArea';
import TextProvider from '@encore/ui/TextProvider';
import TooltipProvider from '@encore/ui/TooltipProvider';

import useAuth from '@/features/auth/useAuth';
import type { AuthState } from '@/features/auth/useAuth';
import PlaybackBar from '@/features/player/PlaybackBar';
import { popupSizeItem } from '@/storage/popup';
import useStorageState from '@/storage/useStorageState';

import useResize from '../resize/useResize';
import AppToasts from '../toasts/AppToasts';
import { useSurface } from '../surface/SurfaceProvider';
import AppBar from './AppBar';

const MAX_POPUP_SIZE = { width: 800, height: 600 };
const MIN_POPUP_SIZE = { width: 320, height: 200 };
// Spotify's app links, like `spotify:track:…`, open the desktop app, so notes can link to a song there.
const LINK_SCHEMES = ['spotify'];

// The app uses a hash router, so a link that opens in a new tab needs the route after a hash.
function toHashHref(to: string) {
    return `#${to}`;
}

// A signed-out person goes to the sign-in page, and a signed-in person goes from it to home.
function findRedirect(state: AuthState, pathname: string): string | null {
    const isSignInPage = pathname === '/sign-in';
    if (state === 'signed_out' && !isSignInPage) return '/sign-in';
    if (state === 'signed_in' && isSignInPage) return '/home';
    return null;
}

export default function AppShell() {
    const surface = useSurface();
    const resize = useResize();
    const navigate = useNavigate();
    const location = useLocation();
    const auth = useAuth();
    const redirect = findRedirect(auth.state, location.pathname);
    // The status comes from storage in a moment, so a blank frame is shorter than a spinner.
    const isReady = auth.state !== 'loading' && redirect === null;
    const main = useRef<HTMLElement>(null);
    const lastState = useRef(auth.state);
    const [savedSize, setSavedSize] = useStorageState(
        popupSizeItem,
        resize.popup
    );

    // The sign-in button goes away after a sign-in, so focus moves to the page in its place.
    useEffect(() => {
        const isNewSignIn =
            lastState.current === 'signed_out' && auth.state === 'signed_in';
        lastState.current = auth.state;
        if (isNewSignIn) main.current?.focus();
    }, [auth.state]);

    const content = (
        <TextProvider
            navigate={navigate}
            resolveHref={toHashHref}
            linkSchemes={LINK_SCHEMES}
        >
            {/* One provider groups every tooltip, so the next one along a row opens at once. */}
            <TooltipProvider>
                <div
                    className={clsx(
                        'flex min-h-0 flex-col',
                        // The popup box sets the height. The side panel page has none, so the shell takes the viewport.
                        surface === 'popup' ? 'h-full overflow-hidden' : 'h-dvh'
                    )}
                >
                    {redirect !== null && <Navigate to={redirect} replace />}
                    {isReady && <AppBar policy={resize.bar} />}
                    {isReady && <AppToasts />}
                    <main
                        ref={main}
                        tabIndex={-1}
                        className="flex min-h-0 flex-1 flex-col outline-none"
                    >
                        <ScrollArea
                            className="flex-1"
                            aria-label="Page content"
                        >
                            {isReady && <Outlet />}
                        </ScrollArea>
                    </main>
                    {isReady && resize.bar !== 'hidden' && <PlaybackBar />}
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
