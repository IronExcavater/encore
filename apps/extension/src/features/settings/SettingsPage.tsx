import { useMutation } from '@tanstack/react-query';
import { useId, type ReactNode } from 'react';
import { browser } from 'wxt/browser';

import Button from '@encore/ui/Button';
import Notice from '@encore/ui/Notice';
import Text from '@encore/ui/Text';

import { AppError } from '@/shared/AppError';
import { describeError } from '@/shared/describeError';
import useCaptureShortcut from '@/shared/useCaptureShortcut';

import { canOpenShortcuts, openShortcuts } from './openShortcuts';
import useSites from './useSites';

type SectionProps = {
    title: string;
    error: Error | null;
    children: ReactNode;
};

function Section({ title, error, children }: SectionProps) {
    const headingId = useId();
    const failure = error && describeError(AppError.from(error));

    return (
        <section aria-labelledby={headingId} className="flex flex-col gap-2">
            <Text render={<h2 id={headingId} />} className="font-bold">
                {title}
            </Text>
            {children}
            {failure && (
                <Notice tone="negative" detail={failure.detail}>
                    {failure.title}
                </Notice>
            )}
        </section>
    );
}

/** The settings of the extension: the keys that start a capture, and the sites that need no click. */
export default function SettingsPage() {
    const shortcut = useCaptureShortcut();
    const canChange = canOpenShortcuts();
    const change = useMutation({ mutationFn: openShortcuts });
    const sites = useSites();
    const remove = useMutation({
        mutationFn: async (pattern: string) => {
            await browser.permissions.remove({ origins: [pattern] });
            await sites.refetch();
        },
    });

    return (
        <div className="flex flex-col gap-6 p-4">
            <Text render={<h1 />} className="text-large font-bold">
                Settings
            </Text>
            <Section title="Shortcut" error={change.error}>
                <div className="flex items-center justify-between gap-2">
                    <Text>{shortcut ?? 'None set'}</Text>
                    {canChange && (
                        <Button
                            size="small"
                            aria-label="Change shortcut"
                            onClick={() => change.mutate()}
                        >
                            Change
                        </Button>
                    )}
                </div>
                <Text render={<p />} className="text-small text-subdued">
                    Starts and stops a capture on the page in front.
                    {!canChange &&
                        ' To change it, open the browser settings, select Extensions, then Encore.'}
                </Text>
            </Section>
            <Section title="Allowed sites" error={remove.error ?? sites.error}>
                {sites.data && sites.data.length > 0 && (
                    <ul className="flex flex-col gap-1">
                        {sites.data.map(({ name, pattern }) => (
                            <li
                                key={pattern}
                                className="flex items-center justify-between gap-2"
                            >
                                <Text className="truncate">{name}</Text>
                                <Button
                                    size="small"
                                    aria-label={`Remove ${name}`}
                                    loading={
                                        remove.isPending &&
                                        remove.variables === pattern
                                    }
                                    onClick={() => remove.mutate(pattern)}
                                >
                                    Remove
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
                <Text render={<p />} className="text-small text-subdued">
                    {sites.data?.length === 0
                        ? 'No sites yet. Encore asks the first time you record on a site.'
                        : 'Encore can record on these sites with no click in the toolbar.'}
                </Text>
            </Section>
        </div>
    );
}
