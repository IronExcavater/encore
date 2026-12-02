import { Popover as BasePopover } from '@base-ui/react/popover';
import Text from '../Text/Text';

export type PopoverTitleProps = Omit<BasePopover.Title.Props, 'render'>;

/** The heading that names a Popover, for a screen reader too. */
export default function PopoverTitle({
    children,
    ...props
}: PopoverTitleProps) {
    return (
        <BasePopover.Title {...props} data-part="title">
            <Text inline>{children}</Text>
        </BasePopover.Title>
    );
}
