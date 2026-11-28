import { useEffect, type ComponentProps } from 'react';
import clsx from 'clsx';

import { Check, ExclamationMark, X } from '@return-spotify-lyrics/icons';

import Text from '../Text/Text';
import useField from './useField';
import { listRows, type RulesShow } from './validity';

export type FieldRulesProps = Omit<ComponentProps<'ul'>, 'children'> & {
    /** Which rules show: every rule, ticked as the value changes, only the rules that fail, or only the first one. A failed rule shows once the field shows its error. */
    show?: RulesShow;
};

/**
 * The list under a control that shows the rules and the errors of its Field. Every row stays in the list and only
 * opens or closes, so the other rows never jump.
 */
export default function FieldRules({
    show = 'unmet',
    className,
    ...props
}: FieldRulesProps) {
    const field = useField();
    const registerRules = field?.registerRules;
    useEffect(() => registerRules?.(), [registerRules]);
    if (!field) throw new Error('Field.Rules needs a Field around it.');

    return (
        <ul
            {...props}
            id={field.rulesId}
            className={clsx('field-rules', className)}
            data-show={show}
        >
            {listRows(field, show).map((row) => (
                <li
                    key={row.key}
                    data-part="row"
                    data-source={row.source}
                    data-shown={row.shown || undefined}
                    data-met={row.met || undefined}
                >
                    <span data-part="clip">
                        <span data-part="line">
                            <span data-part="mark" aria-hidden>
                                <Check data-part="check" />
                                <X data-part="cross" />
                                <ExclamationMark data-part="alert" />
                            </span>
                            <Text inline>
                                {/* The marks are only pictures, so a screen reader hears the state of a rule in words. */}
                                {row.source === 'rule' && (
                                    <span className="sr-only">
                                        {row.met ? 'Done: ' : 'Not done: '}
                                    </span>
                                )}
                                {row.text}
                            </Text>
                        </span>
                    </span>
                </li>
            ))}
        </ul>
    );
}
