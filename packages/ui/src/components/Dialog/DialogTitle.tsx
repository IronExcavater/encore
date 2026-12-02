import { Dialog as BaseDialog } from '@base-ui/react/dialog';

import Text from '../Text/Text';

export type DialogTitleProps = Omit<BaseDialog.Title.Props, 'render'>;

/** The heading that names a Dialog, for a screen reader too. It is the first heading in the dialog, so it is a level 1. */
export default function DialogTitle({ children, ...props }: DialogTitleProps) {
    return (
        <BaseDialog.Title {...props} render={<h1 />} data-part="title">
            <Text inline>{children}</Text>
        </BaseDialog.Title>
    );
}
