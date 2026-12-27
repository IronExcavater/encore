import { expect, spyOn, waitFor, within } from 'storybook/test';

import {
    closingMenuSession,
    scrollbarFlashSession,
} from '@encore/capture/fixtures';

import InspectPage from '@/features/inspect/InspectPage';
import { AppError } from '@/shared/AppError';
import { captureProxy } from '@/shared/captureProxy';

import preview from '../../.storybook/preview';
import { AppFrame, pretendCapture } from './shared';

const meta = preview.meta({
    component: InspectPage,
    beforeEach: () => pretendCapture([closingMenuSession({ fixed: false })]),
    render: () => (
        <AppFrame surface="sidepanel">
            <InspectPage />
        </AppFrame>
    ),
});

/** A capture of a menu that moves 90 px while it closes. A person steps through it, names a target and reads the events. */
export const ClosingMenu = meta.story({
    play: async ({ canvas, userEvent, step }) => {
        const page = within(document.body);
        await canvas.findByText('Frame 1 / 12 · +0 ms');

        await step(
            'Next change moves to the first frame that changed',
            async () => {
                await userEvent.click(
                    canvas.getByRole('button', { name: 'Next change' })
                );
                await expect(
                    canvas.getByText('Frame 4 / 12 · +48 ms')
                ).toBeVisible();
                await expect(
                    canvas.getByRole('slider', { name: 'Frame' })
                ).toHaveValue('3');
            }
        );

        await step('An arrow key on a button steps one frame', async () => {
            await userEvent.keyboard('{ArrowLeft}');
            await expect(
                canvas.getByText('Frame 3 / 12 · +32 ms')
            ).toBeVisible();
        });

        await step('An arrow key on the slider steps one frame', async () => {
            canvas.getByRole('slider', { name: 'Frame' }).focus();
            await userEvent.keyboard('{ArrowRight}');
            await expect(
                canvas.getByText('Frame 4 / 12 · +48 ms')
            ).toBeVisible();
        });

        await step('A new name shows in the list', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Rename Column menu' })
            );
            const name = await page.findByRole('textbox', { name: 'Name' });
            await userEvent.clear(name);
            await userEvent.type(name, 'Sort menu');
            await userEvent.click(page.getByRole('button', { name: 'Save' }));
            await expect(
                await canvas.findByRole('listitem', { name: 'Sort menu' })
            ).toBeVisible();
        });

        await step('The Events tab lists the events in order', async () => {
            await userEvent.click(canvas.getByRole('tab', { name: 'Events' }));
            const events = await within(
                await canvas.findByRole('tabpanel', { name: 'Events' })
            ).findAllByRole('listitem');
            await expect(events.map((event) => event.textContent)).toEqual([
                '+0 ms · Pointer down on Album options',
                '+0 ms · Pointer up on Album options',
                '+32 ms · Pointer down on Move right',
                '+32 ms · Pointer up on Move right',
            ]);
        });

        await step('An event moves the timeline to its frame', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: /Pointer up on Move right/ })
            );
            await expect(
                canvas.getByText('Frame 3 / 12 · +32 ms')
            ).toBeVisible();
        });

        await step('A finding moves the timeline to its frame', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: /Sort menu moved/ })
            );
            await expect(
                canvas.getByText('Frame 4 / 12 · +48 ms')
            ).toBeVisible();
        });
    },
});

/** After a fix, a person captures the same menu again, and the report compares the two captures. */
export const VerifyFix = meta.story({
    beforeEach: async () => {
        spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
        await pretendCapture([closingMenuSession({ fixed: false })], {
            next: closingMenuSession({ fixed: true }),
        });
    },
    play: async ({ canvas, userEvent, step }) => {
        const page = within(document.body);

        await step('Capture again records until Stop', async () => {
            await userEvent.click(
                await canvas.findByRole('button', { name: 'Capture again' })
            );
            await userEvent.click(
                await canvas.findByRole('button', { name: 'Stop' })
            );
            await expect(
                await canvas.findByRole('heading', { name: /^Capture 2/ })
            ).toBeVisible();
        });

        await step('The report compares the two captures', async () => {
            await userEvent.click(canvas.getByRole('tab', { name: 'Report' }));
            await expect(
                await canvas.findByText(/after 405 px throughout/)
            ).toBeVisible();
        });

        await step(
            'The expected text stays after a look at Targets',
            async () => {
                await userEvent.type(
                    canvas.getByRole('textbox', { name: 'Expected behaviour' }),
                    'fade out in place'
                );
                await userEvent.click(
                    canvas.getByRole('tab', { name: 'Targets' })
                );
                await userEvent.click(
                    canvas.getByRole('tab', { name: 'Report' })
                );
                await expect(
                    await canvas.findByRole('textbox', {
                        name: 'Expected behaviour',
                    })
                ).toHaveValue('fade out in place');
            }
        );

        await step('Copy report copies what shows', async () => {
            await userEvent.click(
                canvas.getByRole('button', { name: 'Copy report' })
            );
            await waitFor(() =>
                expect(page.getByText('Report copied')).toBeVisible()
            );
            await expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
                expect.stringContaining(
                    'Expected behaviour — fade out in place'
                )
            );
        });
    },
});

/** A second capture of something else reports on its own, until a person asks for the comparison. */
export const AnotherBug = meta.story({
    beforeEach: () =>
        pretendCapture([
            closingMenuSession({ fixed: false }),
            scrollbarFlashSession({ fixed: false }),
        ]),
    play: async ({ canvas, userEvent }) => {
        await userEvent.click(
            await canvas.findByRole('tab', { name: 'Report' })
        );
        const compare = await canvas.findByRole('switch', {
            name: 'Compare with capture 1',
        });
        const report = within(
            await canvas.findByRole('tabpanel', { name: 'Report' })
        );
        await expect(compare).not.toBeChecked();
        await expect(report.getByText(/The page overflowed/)).toBeVisible();
        await expect(
            report.queryByText(/while closing/)
        ).not.toBeInTheDocument();

        await userEvent.click(compare);
        await expect(await report.findByText(/while closing/)).toBeVisible();
    },
});

/** The outlines on the page follow the frame while the switch is on. */
export const Outlines = meta.story({
    play: async ({ canvas, userEvent }) => {
        const outlined = (x: number) =>
            expect(captureProxy.outline).toHaveBeenLastCalledWith({
                tabId: 1,
                origin: 'http://localhost:6006',
                boxes: expect.arrayContaining([
                    expect.objectContaining({ label: 'Album options', x }),
                ]),
            });
        await userEvent.click(
            await canvas.findByRole('switch', { name: 'Show outlines' })
        );
        await waitFor(() => outlined(405));
        await userEvent.click(
            canvas.getByRole('button', { name: 'Next change' })
        );
        await waitFor(() => outlined(495));
    },
});

/** The captured page is gone, so the inspector says why it draws no outlines. */
export const LostPage = meta.story({
    beforeEach: () =>
        pretendCapture([closingMenuSession({ fixed: false })], {
            outline: async () => {
                throw new AppError('page_lost', 'browser');
            },
        }),
    play: async ({ canvas, userEvent }) => {
        await userEvent.click(
            await canvas.findByRole('switch', { name: 'Show outlines' })
        );
        // The notice fades in, so it takes a moment to show.
        await waitFor(() => expect(canvas.getByRole('alert')).toBeVisible());
        await expect(canvas.getByRole('alert')).toHaveTextContent(
            'The captured page closed or shows another site.'
        );
    },
});

/** Before the first capture, a person records from the panel and lands on what it found. */
export const NoCapture = meta.story({
    beforeEach: () =>
        pretendCapture([], { next: closingMenuSession({ fixed: false }) }),
    play: async ({ canvas, userEvent }) => {
        await expect(
            await canvas.findByText('Or press Alt+Shift+R on the page')
        ).toBeVisible();
        await expect(
            canvas.getByRole('list', { name: 'How to capture a bug' })
        ).toBeVisible();
        await userEvent.click(canvas.getByRole('button', { name: 'Record' }));
        await userEvent.click(
            await canvas.findByRole('button', { name: 'Stop' })
        );
        await expect(
            await canvas.findByRole('button', { name: /Column menu moved/ })
        ).toBeVisible();
    },
});

/** A person looks for the element to record, then changes their mind. */
export const PickElement = meta.story({
    beforeEach: () => pretendCapture([]),
    play: async ({ canvas, userEvent }) => {
        await userEvent.click(
            await canvas.findByRole('button', { name: 'Pick and record' })
        );
        await expect(
            await canvas.findByText(
                'Select an element on the page to record it.'
            )
        ).toBeVisible();
        await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
        await expect(
            await canvas.findByRole('button', { name: 'Pick and record' })
        ).toBeEnabled();
    },
});

/** The shortcut starts the first capture while the inspector is open, and Stop shows what it recorded. */
export const FirstCapture = meta.story({
    beforeEach: () =>
        pretendCapture([], {
            next: closingMenuSession({ fixed: false }),
            state: { status: 'recording' },
        }),
    play: async ({ canvas, userEvent }) => {
        await expect(
            await canvas.findByText('Recording on localhost:6006')
        ).toBeVisible();
        await userEvent.click(canvas.getByRole('button', { name: 'Stop' }));
        await expect(
            await canvas.findByRole('heading', { name: /^Capture 1/ })
        ).toBeVisible();
    },
});

/** The shortcut can't record the browser's own page, so the open inspector says why it has no capture. */
export const FailedStart = meta.story({
    beforeEach: () =>
        pretendCapture([], {
            state: {
                error: {
                    code: 'unsupported_page',
                    source: 'browser',
                    detail: 'Cannot access a chrome:// URL',
                },
            },
        }),
    play: async ({ canvas, userEvent }) => {
        // The notice fades in, so it takes a moment to show.
        await waitFor(() => expect(canvas.getByRole('alert')).toBeVisible());
        await expect(canvas.getByRole('alert')).toHaveTextContent(
            "Encore can't capture on this page."
        );
        await userEvent.click(canvas.getByRole('button', { name: 'Dismiss' }));
        await waitFor(() =>
            expect(canvas.queryByRole('alert')).not.toBeInTheDocument()
        );
    },
});
