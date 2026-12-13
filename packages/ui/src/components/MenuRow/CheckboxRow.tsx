import { Menu as BaseMenu } from '@base-ui/react/menu';
import clsx from 'clsx';
import { Check } from '@encore/icons';
import MenuRowContent, { type SharedRowProps } from './MenuRowContent';

export type CheckboxRowProps = SharedRowProps &
    Omit<
        BaseMenu.CheckboxItem.Props,
        | 'className'
        | 'style'
        | 'children'
        | 'render'
        | 'closeOnClick'
        | 'checked'
        | 'defaultChecked'
        | 'onCheckedChange'
    > & {
        /** A shortcut like `mod+s` or `mod+shift+q`, in the notation of the person's system. The row shows it, but the keys don't run the action. */
        shortcut?: string | undefined;
        /** Stops the row from changing. It stays focusable, as the ARIA menu pattern says. */
        disabled?: boolean;
        /** Called when a person turns the row on or off. */
        onCheckedChange?: ((checked: boolean) => void) | undefined;
    } & (
        | {
              /** Whether the row is on, for a row that the parent controls. */
              checked: boolean;
              defaultChecked?: never;
          }
        | {
              /** Whether the row is on at first, for a row that keeps its own state. */
              defaultChecked: boolean;
              checked?: never;
          }
    );

/** A row that a person turns on or off, with a check mark when it is on. It leaves the menu open. */
export default function CheckboxRow({
    children,
    icon,
    tone = 'neutral',
    shortcut,
    disabled = false,
    checked,
    defaultChecked,
    onCheckedChange,
    closeOnClick = false,
    className,
    ...props
}: CheckboxRowProps) {
    return (
        <BaseMenu.CheckboxItem
            {...props}
            checked={checked}
            defaultChecked={defaultChecked}
            onCheckedChange={(next) => onCheckedChange?.(next)}
            disabled={disabled}
            closeOnClick={closeOnClick}
            className={clsx('menu-row', className)}
            data-kind="checkbox"
            data-tone={tone}
        >
            <MenuRowContent
                icon={icon}
                shortcut={shortcut}
                end={
                    <BaseMenu.CheckboxItemIndicator data-part="check">
                        <Check aria-hidden />
                    </BaseMenu.CheckboxItemIndicator>
                }
            >
                {children}
            </MenuRowContent>
        </BaseMenu.CheckboxItem>
    );
}
