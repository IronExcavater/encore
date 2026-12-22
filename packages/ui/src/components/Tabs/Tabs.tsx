import type { CSSProperties, ReactNode } from 'react';
import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import clsx from 'clsx';

import Text from '../Text/Text';

export type TabItem<Value extends string> = {
    value: Value;
    /** The text of the tab, which also names its panel. */
    label: ReactNode;
    /** An icon before the text. */
    icon?: ReactNode;
    /** What the panel shows while its tab is chosen. */
    content: ReactNode;
    disabled?: boolean | undefined;
};

export type TabsProps<Value extends string = string> = Omit<
    BaseTabs.Root.Props,
    | 'value'
    | 'defaultValue'
    | 'onValueChange'
    | 'className'
    | 'style'
    | 'children'
    | 'render'
    | 'orientation'
> & {
    /** The tabs, in order, each with the content of its panel. */
    tabs: readonly TabItem<Value>[];
    /** The chosen tab, for tabs that the parent controls. */
    value?: Value | undefined;
    /** The tab chosen at first. Without one, the first tab is chosen. */
    defaultValue?: Value | undefined;
    /** Called with the new value when a person chooses another tab. */
    onValueChange?:
        | ((value: Value, details: BaseTabs.Root.ChangeEventDetails) => void)
        | undefined;
    /** The name of the tab list, when no heading names it. */
    'aria-label'?: string | undefined;
    /** The size of the tabs and their text, the same scale as Button and TextField. */
    size?: 'small' | 'medium' | 'large';
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

/**
 * A row of tabs over one panel, like the lyrics, queue and credits of the playing track, on Base UI's `Tabs`. A line
 * slides under the chosen tab, and the arrow keys move between tabs and show each one at once.
 */
export default function Tabs<Value extends string = string>({
    tabs,
    value,
    defaultValue,
    onValueChange,
    'aria-label': ariaLabel,
    size = 'medium',
    className,
    ...props
}: TabsProps<Value>) {
    return (
        <BaseTabs.Root
            {...props}
            // Base UI types the value as unknown, and only the values of `tabs` reach it.
            value={value}
            defaultValue={defaultValue ?? tabs[0]?.value}
            onValueChange={(next, details) =>
                onValueChange?.(next as Value, details)
            }
            className={clsx('tabs', className)}
            data-size={size}
        >
            {/* The panels show at once, so a tab shows its panel as soon as it gets focus. */}
            <BaseTabs.List
                activateOnFocus
                aria-label={ariaLabel}
                data-part="list"
            >
                {tabs.map((tab) => (
                    <BaseTabs.Tab
                        key={tab.value}
                        value={tab.value}
                        disabled={tab.disabled}
                        data-part="tab"
                    >
                        {tab.icon && (
                            <span data-part="icon" aria-hidden>
                                {tab.icon}
                            </span>
                        )}
                        <Text inline data-part="label">
                            {tab.label}
                        </Text>
                    </BaseTabs.Tab>
                ))}
                <BaseTabs.Indicator data-part="indicator" />
            </BaseTabs.List>
            {tabs.map((tab) => (
                <BaseTabs.Panel
                    key={tab.value}
                    value={tab.value}
                    data-part="panel"
                >
                    {tab.content}
                </BaseTabs.Panel>
            ))}
        </BaseTabs.Root>
    );
}
