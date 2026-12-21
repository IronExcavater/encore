import type { CSSProperties, ReactNode } from 'react';
import { Select as BaseSelect } from '@base-ui/react/select';
import clsx from 'clsx';

import { Check, ChevronDown } from '@encore/icons';

import { COLLISION_PADDING, POSITION_METHOD } from '../../helpers/floating';
import { MENU_GAP } from '../Menu/MenuPopup';
import ScrollArea from '../ScrollArea/ScrollArea';
import Text from '../Text/Text';

export type OptionBoxOption<Value extends string> = {
    value: Value;
    /** The text of the option, which the box shows once it is chosen. */
    label: string;
    /** An icon before the text. */
    icon?: ReactNode;
    disabled?: boolean | undefined;
};

export type OptionBoxProps<Value extends string = string> = Omit<
    BaseSelect.Root.Props<Value>,
    | 'items'
    | 'multiple'
    | 'value'
    | 'defaultValue'
    | 'onValueChange'
    | 'children'
    | 'itemToStringLabel'
    | 'itemToStringValue'
    | 'isItemEqualToValue'
> & {
    /** The name of the box, above it. Without one, give the box an `aria-label`. */
    label?: ReactNode;
    /** The choices, in order. */
    options: readonly OptionBoxOption<Value>[];
    /** The chosen value, for a box that the parent controls. `null` chooses nothing. */
    value?: Value | null | undefined;
    /** The value chosen at first. Without one, the box shows the placeholder. */
    defaultValue?: Value | null | undefined;
    /** Called with the new value when a person chooses an option. */
    onValueChange?: ((value: Value) => void) | undefined;
    /** What the box shows while nothing is chosen. */
    placeholder?: string | undefined;
    /** The height and the text size of the box, the same as a TextField of that size. */
    size?: 'small' | 'medium' | 'large';
    'aria-label'?: string | undefined;
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

/**
 * A box that opens a list of options, where a person chooses one, on Base UI's `Select`. The list has the look of a
 * Menu, and the box sends its value with a form under its `name`.
 */
export default function OptionBox<Value extends string = string>({
    label,
    options,
    onValueChange,
    placeholder = 'Choose…',
    size = 'medium',
    'aria-label': ariaLabel,
    className,
    style,
    ...props
}: OptionBoxProps<Value>) {
    return (
        <BaseSelect.Root
            {...props}
            items={options}
            // The page stays live around the open list, so one click on another control closes it and acts.
            modal={false}
            // Only a cleared value is null, and a person can't clear one, so the callback gets a value.
            onValueChange={(next) => {
                if (next !== null) onValueChange?.(next);
            }}
        >
            <div
                className={clsx('option-box', className)}
                style={style}
                data-size={size}
            >
                {label !== undefined && (
                    <BaseSelect.Label data-part="label">
                        <Text inline>{label}</Text>
                    </BaseSelect.Label>
                )}
                <BaseSelect.Trigger data-part="box" aria-label={ariaLabel}>
                    <BaseSelect.Value
                        data-part="value"
                        placeholder={placeholder}
                    />
                    <BaseSelect.Icon data-part="chevron">
                        <ChevronDown aria-hidden />
                    </BaseSelect.Icon>
                </BaseSelect.Trigger>
            </div>
            <BaseSelect.Portal>
                {/* The list opens below the box like a Menu, so a narrow surface never covers the box with it. */}
                <BaseSelect.Positioner
                    positionMethod={POSITION_METHOD}
                    className="menu-positioner"
                    side="bottom"
                    align="start"
                    sideOffset={MENU_GAP}
                    collisionPadding={COLLISION_PADDING}
                    alignItemWithTrigger={false}
                >
                    <BaseSelect.Popup className="menu">
                        {/* The options take focus themselves, so the area isn't a tab stop. */}
                        <ScrollArea
                            focusable={false}
                            visibility="scroll"
                            data-part="rows"
                        >
                            {options.map((option) => (
                                <BaseSelect.Item
                                    key={option.value}
                                    value={option.value}
                                    disabled={option.disabled ?? false}
                                    className="menu-row"
                                    data-kind="option"
                                >
                                    {option.icon !== undefined && (
                                        <span data-part="icon" aria-hidden>
                                            {option.icon}
                                        </span>
                                    )}
                                    <BaseSelect.ItemText
                                        render={<Text inline />}
                                        data-part="label"
                                    >
                                        {option.label}
                                    </BaseSelect.ItemText>
                                    <BaseSelect.ItemIndicator data-part="check">
                                        <Check aria-hidden />
                                    </BaseSelect.ItemIndicator>
                                </BaseSelect.Item>
                            ))}
                        </ScrollArea>
                    </BaseSelect.Popup>
                </BaseSelect.Positioner>
            </BaseSelect.Portal>
        </BaseSelect.Root>
    );
}
