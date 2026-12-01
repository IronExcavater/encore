import { useEffect, type ComponentProps } from 'react';
import clsx from 'clsx';

import Notice, { type NoticeTone } from '../Notice/Notice';
import useField from './useField';
import { listRows, type RuleRow, type RulesShow } from './validity';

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
                <Notice
                    key={row.key}
                    // A row is part of the list, and the control already reads the error out, so a row is no alert.
                    role="listitem"
                    render={<li />}
                    data-part="row"
                    tone={toneOf(row, field.invalid)}
                    open={row.shown}
                >
                    {/* The icons are only pictures, so a screen reader hears the state of a rule in words. */}
                    {row.source === 'rule' && (
                        <span className="sr-only">
                            {row.met ? 'Done: ' : 'Not done: '}
                        </span>
                    )}
                    {row.text}
                </Notice>
            ))}
        </ul>
    );
}

// A rule is a hint until it is met, or until its field shows the error. A message of the browser is always an error.
function toneOf(row: RuleRow, invalid: boolean): NoticeTone {
    if (row.source === 'browser') return 'negative';
    if (row.met) return 'positive';
    return invalid ? 'negative' : 'hint';
}
