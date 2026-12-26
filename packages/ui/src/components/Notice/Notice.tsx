import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import { useRender } from '@base-ui/react/use-render';
import clsx from 'clsx';

import {
    ErrorIcon,
    HintIcon,
    InfoIcon,
    SuccessIcon,
    WarningIcon,
    X,
} from '@encore/icons';

import { COLLISION_PADDING, POSITION_METHOD } from '../../helpers/floating';
import Button from '../Button/Button';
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
    /** What kind of message it is, which picks its icon and colour: an error, a warning, a fact, a success or a hint. */
    tone?: NoticeTone;
    /** A second line with more about the message, like the error text of a service. */
    detail?: ReactNode;
    /** Whether the notice shows. A closed notice keeps its place and takes no space, so it opens and closes in place. */
    open?: boolean;
    /**
     * The element that the notice floats under, like the button that sent a form. The notice then floats over the page,
     * like a tooltip that stays open, and moves nothing. Without it, the notice takes its place in the page.
     */
    anchor?: BaseTooltip.Positioner.Props['anchor'];
    /** Adds a button that dismisses the notice. The consumer closes or removes the notice. */
    onDismiss?: (() => void) | undefined;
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
    anchor,
    onDismiss,
    render,
    className,
    children,
    ...props
}: NoticeProps) {
    const Icon = ICONS[tone];
    const isAnchored = anchor !== undefined && anchor !== null;

    const notice = useRender({
        render,
        defaultTagName: 'div',
        props: {
            role: tone === 'negative' ? 'alert' : 'status',
            ...props,
            className: clsx('notice', className),
            'data-tone': tone,
            'data-open': open || undefined,
            'data-anchored': isAnchored || undefined,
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
                        {onDismiss && (
                            <Button
                                variant="tertiary"
                                size="small"
                                icon={<X />}
                                aria-label="Dismiss"
                                onClick={onDismiss}
                            />
                        )}
                    </span>
                </span>
            ),
        },
    });
    if (!isAnchored) return notice;

    // The tooltip parts place the notice, and a provider of its own keeps it out of the delays of other tooltips.
    return (
        <BaseTooltip.Provider>
            <BaseTooltip.Root open={open} onOpenChange={stayOpen}>
                <BaseTooltip.Portal>
                    <BaseTooltip.Positioner
                        positionMethod={POSITION_METHOD}
                        className="notice-positioner"
                        anchor={anchor}
                        side="bottom"
                        align="start"
                        sideOffset={8}
                        collisionPadding={COLLISION_PADDING}
                    >
                        <BaseTooltip.Popup render={notice} />
                    </BaseTooltip.Positioner>
                </BaseTooltip.Portal>
            </BaseTooltip.Root>
        </BaseTooltip.Provider>
    );
}

// Only the `open` prop closes the notice, so Escape and a press outside go on to the rest of the page.
function stayOpen(
    _open: boolean,
    details: BaseTooltip.Root.ChangeEventDetails
) {
    details.cancel();
    details.allowPropagation();
}
