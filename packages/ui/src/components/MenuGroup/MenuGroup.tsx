import {
    createContext,
    useContext,
    type CSSProperties,
    type ReactNode,
} from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import clsx from 'clsx';
import Text from '../Text/Text';

export type MenuGroupProps<Value = string> = Omit<
    BaseMenu.Group.Props,
    'className' | 'style' | 'children' | 'render'
> & {
    /** The heading that names the group. */
    label?: ReactNode;
    /** The chosen value, for a set of choices that the parent controls. With it, each MenuRow inside takes a `value`. */
    value?: Value | undefined;
    /** The value that is chosen at first, for a set of choices that keeps its own state. */
    defaultValue?: Value | undefined;
    /** Called when a person chooses a row. */
    onValueChange?: ((value: Value) => void) | undefined;
    children: ReactNode;
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

const MenuChoiceContext = createContext(false);

/** Whether a row is inside a MenuGroup with a value, where it can be one of several choices. */
export function useMenuChoice(): boolean {
    return useContext(MenuChoiceContext);
}

/**
 * A group of menu rows with a heading, on Base UI's `Menu.Group`. With a `value` or `defaultValue`, its rows are a set
 * of choices, and a person chooses one.
 */
export default function MenuGroup<Value = string>({
    label,
    value,
    defaultValue,
    onValueChange,
    children,
    className,
    ...props
}: MenuGroupProps<Value>) {
    const isChoice = value !== undefined || defaultValue !== undefined;
    const rows = isChoice ? (
        <BaseMenu.RadioGroup
            value={value}
            defaultValue={defaultValue}
            onValueChange={(next: Value) => onValueChange?.(next)}
        >
            {children}
        </BaseMenu.RadioGroup>
    ) : (
        children
    );

    return (
        <BaseMenu.Group {...props} className={clsx('menu-group', className)}>
            {label !== undefined && (
                <BaseMenu.GroupLabel data-part="label">
                    <Text inline>{label}</Text>
                </BaseMenu.GroupLabel>
            )}
            <MenuChoiceContext value={isChoice}>{rows}</MenuChoiceContext>
        </BaseMenu.Group>
    );
}
