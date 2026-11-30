import ActionRow, { type ActionRowProps } from './ActionRow';
import LinkRow, { type LinkRowProps } from './LinkRow';

type KindKey = 'href';

// Each kind refuses the props that pick another kind, so a row has one kind.
type Only<Props, Keys extends KindKey> = Props & {
    [Key in Exclude<KindKey, Keys>]?: never;
};

export type MenuRowProps =
    Only<LinkRowProps, 'href'> | Only<ActionRowProps, never>;

/**
 * One row of a Menu or ContextMenu. Its props pick its kind: `href` makes a link, and with none of them it is an
 * action that runs its `onClick`. Every kind closes the menu on a click unless `closeOnClick` says otherwise.
 */
export default function MenuRow(props: MenuRowProps) {
    if (props.href !== undefined) {
        return <LinkRow {...props} />;
    }
    return <ActionRow {...props} />;
}
