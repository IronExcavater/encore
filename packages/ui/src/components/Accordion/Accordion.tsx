import type { CSSProperties } from 'react';
import { Accordion as BaseAccordion } from '@base-ui/react/accordion';
import clsx from 'clsx';

export type AccordionProps<Value = string> = Omit<
    BaseAccordion.Root.Props<Value>,
    'className' | 'style' | 'render' | 'orientation' | 'loopFocus'
> & {
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

/**
 * A stack of AccordionItem sections that a person opens and closes, on Base UI's `Accordion`. The value is the list of
 * open items. A closed section stays in the page, so find in page opens the section that holds a match.
 */
export default function Accordion<Value = string>({
    multiple = true,
    hiddenUntilFound = true,
    className,
    ...props
}: AccordionProps<Value>) {
    return (
        <BaseAccordion.Root
            // Sections that open on their own let a person compare two of them, and nothing moves out of view.
            multiple={multiple}
            hiddenUntilFound={hiddenUntilFound}
            {...props}
            className={clsx('accordion', className)}
        />
    );
}
