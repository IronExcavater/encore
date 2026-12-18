/** The checks that the browser makes, in the order that their messages show. */
const VALIDITY_KEYS = [
    'valueMissing',
    'typeMismatch',
    'badInput',
    'patternMismatch',
    'tooShort',
    'tooLong',
    'rangeUnderflow',
    'rangeOverflow',
    'stepMismatch',
] as const;

export type ValidityKey = (typeof VALIDITY_KEYS)[number];

/** Our own text for each check of the browser, in place of the browser's message, which names the problem. */
export type FieldMessages = Partial<Record<ValidityKey, string>>;

/** One rule of a Field and whether the value keeps it now. */
export type RuleResult = {
    text: string;
    met: boolean;
};

/** Which rows a Field.Rules shows: every rule, the rules that fail, or only the first failure. */
export type RulesShow = 'all' | 'unmet' | 'first';

/** One row of a Field.Rules: the browser's message or a rule, and whether it shows now. */
export type RuleRow = {
    key: string;
    text: string;
    source: 'browser' | 'rule';
    met: boolean;
    shown: boolean;
};

/** The first check of the browser that the value fails, or `undefined` when it passes them all. */
export function findFailedCheck(
    validity: Pick<ValidityState, ValidityKey>
): ValidityKey | undefined {
    return VALIDITY_KEYS.find((key) => validity[key]);
}

/**
 * Whether a field shows its error. The value must fail a check, and the person must be done with the field: a change
 * event or a submit, the same moments that set `:user-invalid`. A field at its first value waits for a submit, so a
 * value that the app set doesn't show an error before then.
 */
export function showsError(state: {
    failing: boolean;
    done: boolean;
    atDefault: boolean;
    asked: boolean;
}): boolean {
    return state.failing && state.done && (state.asked || !state.atDefault);
}

/**
 * The rows of a Field.Rules. The browser's message shows only when no rule fails, so the rules speak first. A failed
 * rule shows once the field shows its error, and `all` also shows each rule from the start, ticked as it is met.
 */
export function listRows(
    status: {
        invalid: boolean;
        failedCheck: boolean;
        message: string;
        results: readonly RuleResult[];
    },
    show: RulesShow
): RuleRow[] {
    const rows: RuleRow[] = [
        {
            key: 'browser',
            text: status.message,
            source: 'browser',
            met: false,
            shown: status.invalid && status.failedCheck,
        },
        ...status.results.map((result, index) => ({
            key: `rule-${index}`,
            text: result.text,
            source: 'rule' as const,
            met: result.met,
            shown: show === 'all' || (status.invalid && !result.met),
        })),
    ];
    if (show !== 'first') return rows;

    const first = rows.find((row) => row.shown);
    return rows.map((row) => ({ ...row, shown: row === first }));
}

/** Whether a submit skips the checks, because its button has `formNoValidate`, like a button that saves a draft. */
export function skipsChecks(submitter: object | null): boolean {
    return (
        submitter !== null &&
        'formNoValidate' in submitter &&
        submitter.formNoValidate === true
    );
}
