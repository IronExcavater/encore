import { Menu as BaseMenu } from '@base-ui/react/menu';
import clsx from 'clsx';
import { Check } from '@encore/icons';
import { useMenuChoice } from '../MenuGroup/MenuGroup';
import MenuRowContent, { type SharedRowProps } from './MenuRowContent';

export type RadioRowProps<Value = string> = SharedRowProps &
    Omit<
        BaseMenu.RadioItem.Props,
        'className' | 'style' | 'children' | 'render' | 'closeOnClick' | 'value'
    > & {
        /** The value that the row stands for in its MenuGroup. */
        value: Value;
        /** A shortcut like `mod+s` or `mod+shift+q`, in the notation of the person's system. The row shows it, but the keys don't run the action. */
        shortcut?: string | undefined;
        /** Stops a person from choosing the row. It stays focusable, as the ARIA menu pattern says. */
        disabled?: boolean;
    };

/** A row that is one of the choices of its MenuGroup, with a check mark when it is chosen. It leaves the menu open. */
export default function RadioRow<Value = string>({
    value,
    children,
    icon,
    tone = 'neutral',
    shortcut,
    disabled = false,
    closeOnClick = false,
    className,
    ...props
}: RadioRowProps<Value>) {
    const isChoice = useMenuChoice();
    if (!isChoice) {
        throw new Error(
            'MenuRow with a value needs a MenuGroup with a value or defaultValue'
        );
    }

    return (
        <BaseMenu.RadioItem
            {...props}
            value={value}
            disabled={disabled}
            closeOnClick={closeOnClick}
            className={clsx('menu-row', className)}
            data-kind="radio"
            data-tone={tone}
        >
            <MenuRowContent
                icon={icon}
                shortcut={shortcut}
                end={
                    <BaseMenu.RadioItemIndicator data-part="check">
                        <Check aria-hidden />
                    </BaseMenu.RadioItemIndicator>
                }
            >
                {children}
            </MenuRowContent>
        </BaseMenu.RadioItem>
    );
}
