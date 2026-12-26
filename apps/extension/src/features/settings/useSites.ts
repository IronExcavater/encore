import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { browser } from 'wxt/browser';

import { toSites } from './toSites';

const SITES_KEY = ['sites'] as const;

/** The sites that a person allowed, which stay current when the popup or the browser changes them. */
export default function useSites() {
    const queryClient = useQueryClient();

    useEffect(() => {
        const refresh = () =>
            void queryClient.invalidateQueries({ queryKey: SITES_KEY });
        browser.permissions.onAdded.addListener(refresh);
        browser.permissions.onRemoved.addListener(refresh);
        return () => {
            browser.permissions.onAdded.removeListener(refresh);
            browser.permissions.onRemoved.removeListener(refresh);
        };
    }, [queryClient]);

    return useQuery({
        queryKey: SITES_KEY,
        queryFn: async () => {
            const { origins } = await browser.permissions.getAll();
            return toSites(origins ?? []);
        },
    });
}
