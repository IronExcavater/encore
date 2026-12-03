import type { CSSProperties, ReactNode } from 'react';
import { Accordion as BaseAccordion } from '@base-ui/react/accordion';
import clsx from 'clsx';

import { ChevronDown } from '@encore/icons';

import Text from '../Text/Text';

export type AccordionItemProps = Omit<
    BaseAccordion.Item.Props,
    'className' | 'style' | 'render' | 'children'
> & {
    /** The heading of the section, which opens and closes it. */
    label: ReactNode;
    /** The level of the heading, so the section takes its place in the outline of the page. */
    level?: 2 | 3 | 4 | 5 | 6;
    /** What the section shows when it is open. */
    children?: ReactNode;
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

/** One section of an Accordion: a heading with a button, and the content that it shows. */
export default function AccordionItem({
    label,
    level = 3,
    className,
    children,
    ...props
}: AccordionItemProps) {
    const Heading = `h${level}` as const;
    return (
        <BaseAccordion.Item
            {...props}
            className={clsx('accordion-item', className)}
        >
            <BaseAccordion.Header render={<Heading />} data-part="heading">
                <BaseAccordion.Trigger data-part="trigger">
                    <ChevronDown aria-hidden data-part="marker" />
                    <Text inline>{label}</Text>
                </BaseAccordion.Trigger>
            </BaseAccordion.Header>
            <BaseAccordion.Panel data-part="panel">
                <div data-part="content">{children}</div>
            </BaseAccordion.Panel>
        </BaseAccordion.Item>
    );
}
