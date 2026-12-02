import { Dialog as BaseDialog } from '@base-ui/react/dialog';

import Text from '../Text/Text';

export type DialogDescriptionProps = Omit<
    BaseDialog.Description.Props,
    'render'
>;

/** The text that says what a Dialog is about. A screen reader reads it after the title. */
export default function DialogDescription({
    children,
    ...props
}: DialogDescriptionProps) {
    return (
        <BaseDialog.Description {...props} data-part="description">
            <Text inline>{children}</Text>
        </BaseDialog.Description>
    );
}
