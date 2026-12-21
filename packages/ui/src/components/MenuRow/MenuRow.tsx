import type { ReactNode } from 'react';
import ActionRow, { type ActionRowProps } from './ActionRow';
import CheckboxRow, { type CheckboxRowProps } from './CheckboxRow';
import LinkRow, { type LinkRowProps } from './LinkRow';
import MenuSubmenu, { type MenuSubmenuProps } from './MenuSubmenu';
import RadioRow, { type RadioRowProps } from './RadioRow';
import ToggleRow, { type ToggleRowProps } from './ToggleRow';

type KindKey =
    'href' | 'content' | 'value' | 'checked' | 'defaultChecked' | 'pressed';

// Each kind refuses the props that pick another kind, so a row has one kind.
type Only<Props, Keys extends KindKey> = Props & {
    [Key in Exclude<KindKey, Keys>]?: never;
};

export type MenuRowProps<Value = string> = (
    | Only<LinkRowProps, 'href'>
    | Only<MenuSubmenuProps, 'content'>
    | Only<RadioRowProps<Value>, 'value'>
    | Only<CheckboxRowProps, 'checked' | 'defaultChecked'>
    | Only<ToggleRowProps, 'pressed'>
    | Only<ActionRowProps, never>
) & {
    /** MenuRows with an icon at the end of the row, like Open or Remove. They show only their icons, and → reaches them. */
    actions?: ReactNode;
};

/**
 * One row of a Menu, and its props pick its kind. `href` makes a link, `content` a row that opens a
 * level of rows, and `value` a choice in a MenuGroup. `checked` or `defaultChecked` makes a row that turns on and off.
 * `pressed` makes an action that turns a state on and off, like Pin column and Unpin column. With none of them, it is an action that runs its `onClick`. Action and link rows close the menu, and `closeOnClick`
 * changes that for any row.
 */
export default function MenuRow<Value = string>({
    actions,
    ...props
}: MenuRowProps<Value>) {
    if (actions === undefined) return renderRow(props);
    return (
        <div role="none" className="menu-inline" data-inline="">
            {renderRow(props)}
            {actions}
        </div>
    );
}

// The props pick the kind of row, so each kind gets only the props it takes.
function renderRow<Value>(props: MenuRowProps<Value>) {
    if (props.href !== undefined) {
        return <LinkRow {...props} />;
    }
    if (props.content !== undefined) {
        return <MenuSubmenu {...props} />;
    }
    if (isChoice(props)) {
        return <RadioRow {...props} />;
    }
    if (props.checked !== undefined || props.defaultChecked !== undefined) {
        return <CheckboxRow {...props} />;
    }
    if (props.pressed !== undefined) {
        return <ToggleRow {...props} />;
    }
    return <ActionRow {...props} />;
}

// A generic value doesn't narrow the union, and only the choice kind can have a value.
function isChoice<Value>(
    props: MenuRowProps<Value>
): props is Only<RadioRowProps<Value>, 'value'> {
    return props.value !== undefined;
}
