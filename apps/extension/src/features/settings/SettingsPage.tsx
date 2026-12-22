import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { browser } from 'wxt/browser';

import Button from '@encore/ui/Button';
import Text from '@encore/ui/Text';

import { toSites } from './toSites';

const PERMISSIONS_KEY = ['permissions'] as const;

/** The settings of the extension: for now, the sites where Encore may record without a click. */
export default function SettingsPage() {
    const headingId = useId();
    const queryClient = useQueryClient();
    const permissions = useQuery({
        queryKey: PERMISSIONS_KEY,
        queryFn: () => browser.permissions.getAll(),
    });
    const remove = useMutation({
        mutationFn: (site: string) =>
            browser.permissions.remove({ origins: [`${site}/*`] }),
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: PERMISSIONS_KEY }),
    });
    const sites = toSites(permissions.data?.origins ?? []);

    return (
        <div className="flex flex-col gap-4 p-4">
            <Text render={<h1 />} className="text-large font-bold">
                Settings
            </Text>
            <section
                aria-labelledby={headingId}
                className="flex flex-col gap-2"
            >
                <Text render={<h2 id={headingId} />} className="font-bold">
                    Allowed sites
                </Text>
                {sites.length === 0 ? (
                    <Text render={<p />} className="text-small text-subdued">
                        No sites yet. Encore asks the first time you record on a
                        site.
                    </Text>
                ) : (
                    <ul className="flex flex-col gap-1">
                        {sites.map((site) => (
                            <li
                                key={site}
                                className="flex items-center justify-between gap-2"
                            >
                                <Text className="truncate">{site}</Text>
                                <Button
                                    size="small"
                                    aria-label={`Remove ${site}`}
                                    onClick={() => remove.mutate(site)}
                                >
                                    Remove
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}
