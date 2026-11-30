import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';

import { MicVocal } from '@encore/icons';
import Link, { type LinkProps } from '@encore/ui/Link';
import Text from '@encore/ui/Text';
import TextProvider from '@encore/ui/TextProvider';

function toHashHref(to: string) {
    return `#${to}`;
}

// A stand-in for the app's router, which shows the route that a link went to.
function RouterDemo(props: LinkProps) {
    const [route, setRoute] = useState('/home');

    return (
        <TextProvider navigate={setRoute} resolveHref={toHashHref}>
            <div className="grid gap-2 text-medium text-subdued">
                <Link {...props} />
                <Text render={<p />} role="status">
                    Route: {route}
                </Text>
            </div>
        </TextProvider>
    );
}

// The browser opens a new tab or a download itself, so the router must leave both alone.
function BrowserLinks(props: LinkProps) {
    const [route, setRoute] = useState('/home');

    return (
        <TextProvider navigate={setRoute} resolveHref={toHashHref}>
            <div className="grid gap-2 text-medium text-subdued">
                <Link {...props} target="_blank">
                    Open the album in a new tab
                </Link>
                <Link {...props} download>
                    Download the cover
                </Link>
                <Text render={<p />} role="status">
                    Route: {route}
                </Text>
            </div>
        </TextProvider>
    );
}

const meta = {
    title: 'Link',
    component: Link,
    // The component defaults give every control a value.
    args: {
        href: '/album/4aawyAB9vmqN3uQ7FjRGTy',
        children: 'Paper Satellites',
        underline: 'hover',
        externalLabel: 'opens in a new tab',
    },
    argTypes: { children: { control: 'text' }, icon: { control: false } },
    render: (args) => <RouterDemo {...args} />,
} satisfies Meta<typeof Link>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Internal: Story = {
    play: async ({ canvas, userEvent, args }) => {
        const link = canvas.getByRole('link', { name: 'Paper Satellites' });
        // A new tab opens the route through the hash router.
        await expect(link).toHaveAttribute('href', `#${args.href}`);

        await userEvent.click(link);
        await waitFor(() =>
            expect(canvas.getByRole('status')).toHaveTextContent(args.href)
        );
    },
};

/** A new tab or a download goes to the browser, not the router, so the route stays the same. */
export const OpensElsewhere: Story = {
    render: (args) => <BrowserLinks {...args} />,
    play: async ({ canvas, userEvent, step }) => {
        for (const name of [
            'Open the album in a new tab',
            'Download the cover',
        ]) {
            await step(name, async () => {
                // The test stops the browser after the link handles the click, so no tab opens and no file saves.
                window.addEventListener(
                    'click',
                    (event) => event.preventDefault(),
                    { once: true }
                );
                await userEvent.click(canvas.getByRole('link', { name }));
                await expect(canvas.getByRole('status')).toHaveTextContent(
                    '/home'
                );
            });
        }
    },
};

export const External: Story = {
    args: {
        href: 'https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy',
        children: 'Open in Spotify',
    },
    play: async ({ canvas }) => {
        const link = canvas.getByRole('link', {
            name: 'Open in Spotify (opens in a new tab)',
        });
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', 'noreferrer');
    },
};

export const WithIcon: Story = {
    args: {
        href: '/artist/4tZwfgrHOc3mvqYlEYSvVi',
        children: 'Daft Punk',
        icon: <MicVocal data-testid="icon" />,
    },
    play: async ({ canvas }) => {
        // The icon only decorates, so the link's name is its text alone.
        const link = canvas.getByRole('link', { name: 'Daft Punk' });
        await expect(within(link).getByTestId('icon')).toBeVisible();
    },
};

/** A link in a sentence needs an underline, so it doesn't stand out by colour alone. */
export const InText: Story = {
    args: {
        href: 'https://lrclib.net',
        children: 'LRCLIB',
        underline: 'always',
    },
    render: (args) => (
        <Text render={<p />} className="w-72 text-subdued">
            Lyrics come from <Link {...args} />, a free and open lyrics
            database.
        </Text>
    ),
};

export const WithoutProvider: Story = {
    render: (args) => <Link {...args} />,
    play: async ({ canvas, args }) => {
        // With no router, a route stays a plain anchor for the browser to follow.
        await expect(
            canvas.getByRole('link', { name: 'Paper Satellites' })
        ).toHaveAttribute('href', args.href);
    },
};
