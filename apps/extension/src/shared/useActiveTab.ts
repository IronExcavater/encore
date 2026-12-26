import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { browser, type Browser } from 'wxt/browser';

const ACTIVE_TAB_KEY = ['activeTab'] as const;

/** The tab in front, which a side panel keeps beside as a person switches tabs. `null` until the browser answers. */
export default function useActiveTab(): Browser.tabs.Tab | null {
    const queryClient = useQueryClient();
    const tab = useQuery({
        queryKey: ACTIVE_TAB_KEY,
        queryFn: async () => {
            const [active] = await browser.tabs.query({
                active: true,
                currentWindow: true,
            });
            return active ?? null;
        },
    });

    useEffect(() => {
        const refresh = () =>
            void queryClient.invalidateQueries({ queryKey: ACTIVE_TAB_KEY });
        // A load can change the tab's site, so the page reads the tab again when one ends.
        const refreshLoaded = (
            _tabId: number,
            change: Browser.tabs.OnUpdatedInfo
        ) => {
            if (change.status === 'complete') refresh();
        };
        browser.tabs.onActivated.addListener(refresh);
        browser.tabs.onUpdated.addListener(refreshLoaded);
        browser.windows.onFocusChanged.addListener(refresh);
        // The toolbar can give access to the tab with no event, so a return to the panel reads the tab again.
        window.addEventListener('focus', refresh);
        return () => {
            browser.tabs.onActivated.removeListener(refresh);
            browser.tabs.onUpdated.removeListener(refreshLoaded);
            browser.windows.onFocusChanged.removeListener(refresh);
            window.removeEventListener('focus', refresh);
        };
    }, [queryClient]);

    return tab.data ?? null;
}
