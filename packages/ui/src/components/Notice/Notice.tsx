import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { useRender } from '@base-ui/react/use-render';
import clsx from 'clsx';

import {
    ErrorIcon,
    HintIcon,
    InfoIcon,
    SuccessIcon,
    WarningIcon,
} from '@encore/icons';

import Text from '../Text/Text';

const ICONS = {
    negative: ErrorIcon,
    warning: WarningIcon,
    info: InfoIcon,
    positive: SuccessIcon,
    hint: HintIcon,
} as const;

/** What a notice says: an error, a warning, a fact, a success or a hint about what to do. */
export type NoticeTone = keyof typeof ICONS;

export type NoticeProps = Omit<ComponentProps<'div'>, 'children'> & {
    tone?: NoticeTone;
    /** A second line with more about the message, like the error text of a service. */
    detail?: ReactNode;
    /** Whether the notice shows. A closed notice keeps its place and takes no space, so it opens and closes in place. */
    open?: boolean;
    /**
     * Where the notice shows. Inline takes its place in the page and moves the content after it. A callout floats under
     * the box that holds it, like a Form, over the content after it, so it moves nothing.
     */
    layout?: 'inline' | 'callout';
    /** Another element to render, like `<li />` in a list. */
    render?: ReactElement | undefined;
    children: ReactNode;
};

/**
 * A short message with the icon of its tone: an error, a warning, a fact, a success or a hint. An error is an alert
 * for screen readers and the others are a status, so a notice that appears is read at once.
 */
export default function Notice({
    tone = 'info',
    detail,
    open = true,
    layout = 'inline',
    render,
    className,
    children,
    ...props
}: NoticeProps) {
    const Icon = ICONS[tone];

    return useRender({
        render,
        defaultTagName: 'div',
        props: {
            role: tone === 'negative' ? 'alert' : 'status',
            ...props,
            className: clsx('notice', className),
            'data-tone': tone,
            'data-open': open || undefined,
            'data-layout': layout,
            children: (
                // The clip lets the row open from no height, because height: auto doesn't animate in every browser.
                <span data-part="clip">
                    <span data-part="line">
                        <Icon data-part="icon" aria-hidden />
                        <span data-part="body">
                            <Text data-part="message">{children}</Text>
                            {detail !== undefined && (
                                <Text data-part="detail">{detail}</Text>
                            )}
                        </span>
                    </span>
                </span>
            ),
        },
    });
}
