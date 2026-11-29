import { describe, expect, it } from 'vitest';

import {
    describeCheck,
    findFailedCheck,
    listRows,
    showsError,
    skipsChecks,
    type ControlLimits,
    type ValidityKey,
} from './validity';

const PASSING: Pick<ValidityState, ValidityKey> = {
    valueMissing: false,
    typeMismatch: false,
    badInput: false,
    patternMismatch: false,
    tooShort: false,
    tooLong: false,
    rangeUnderflow: false,
    rangeOverflow: false,
    stepMismatch: false,
};

const EMAIL: ControlLimits = {
    type: 'email',
    minLength: '',
    maxLength: '',
    min: '',
    max: '',
    step: '',
};

const PASSWORD_RESULTS = [
    { text: 'Use 10 or more characters.', met: false },
    { text: 'Use a letter.', met: true },
    { text: 'Use a number or a special character.', met: false },
];

describe('findFailedCheck', () => {
    it('gives nothing for a value that passes every check', () => {
        expect(findFailedCheck(PASSING)).toBeUndefined();
    });

    it('gives the first check in order when several fail', () => {
        const failing = { ...PASSING, tooLong: true, valueMissing: true };
        expect(findFailedCheck(failing)).toBe('valueMissing');
    });
});

describe('describeCheck', () => {
    it("uses the field's own message first", () => {
        const messages = {
            typeMismatch: 'Type the email that you sign in with.',
        };
        expect(describeCheck('typeMismatch', EMAIL, messages)).toBe(
            'Type the email that you sign in with.'
        );
    });

    it('gives an example for an email address that has the wrong format', () => {
        expect(describeCheck('typeMismatch', EMAIL, {})).toBe(
            'Type an email address, like name@example.com.'
        );
    });

    it('names the limit of a value that is too long', () => {
        const caption = { ...EMAIL, type: 'text', maxLength: '40' };
        expect(describeCheck('tooLong', caption, {})).toBe(
            'Use 40 or fewer characters.'
        );
    });

    it('names the lowest number for a value under the minimum', () => {
        const fade = { ...EMAIL, type: 'number', min: '0' };
        expect(describeCheck('rangeUnderflow', fade, {})).toBe(
            'Use 0 or more.'
        );
    });
});

describe('showsError', () => {
    const failed = {
        failing: true,
        done: true,
        atDefault: false,
        asked: false,
    };

    it('shows the error of a changed value that fails', () => {
        expect(showsError(failed)).toBe(true);
    });

    it('waits while the person still types', () => {
        expect(showsError({ ...failed, done: false })).toBe(false);
    });

    it('shows nothing for a value that passes', () => {
        expect(showsError({ ...failed, failing: false })).toBe(false);
    });

    it('hides the error of a field at its first value before a submit', () => {
        expect(showsError({ ...failed, atDefault: true })).toBe(false);
    });

    it('shows the error of a field at its first value after a submit', () => {
        expect(showsError({ ...failed, atDefault: true, asked: true })).toBe(
            true
        );
    });
});

describe('listRows', () => {
    const invalid = {
        invalid: true,
        failedCheck: false,
        message: '',
        results: PASSWORD_RESULTS,
    };

    it('shows only the failed rules for unmet', () => {
        const shown = listRows(invalid, 'unmet').filter((row) => row.shown);
        expect(shown.map((row) => row.text)).toEqual([
            'Use 10 or more characters.',
            'Use a number or a special character.',
        ]);
    });

    it('shows only the first failure for first', () => {
        const shown = listRows(invalid, 'first').filter((row) => row.shown);
        expect(shown.map((row) => row.text)).toEqual([
            'Use 10 or more characters.',
        ]);
    });

    it('shows every rule for all before the field shows its error', () => {
        const valid = { ...invalid, invalid: false };
        expect(listRows(valid, 'all').filter((row) => row.shown)).toHaveLength(
            3
        );
    });

    it('hides the failed rules for unmet before the field shows its error', () => {
        const valid = { ...invalid, invalid: false };
        expect(listRows(valid, 'unmet').some((row) => row.shown)).toBe(false);
    });

    it("shows the browser's message when a check fails", () => {
        const empty = {
            invalid: true,
            failedCheck: true,
            message: 'Fill in this field.',
            results: [],
        };
        expect(listRows(empty, 'unmet')[0]).toMatchObject({
            source: 'browser',
            shown: true,
        });
    });

    it('shows nothing for first when nothing fails', () => {
        const met = PASSWORD_RESULTS.map((result) => ({
            ...result,
            met: true,
        }));
        const valid = { ...invalid, invalid: false, results: met };
        expect(listRows(valid, 'first').some((row) => row.shown)).toBe(false);
    });
});

describe('skipsChecks', () => {
    it('skips the checks for a submit button with formNoValidate', () => {
        expect(skipsChecks({ formNoValidate: true })).toBe(true);
    });

    it('checks for a submit button without formNoValidate', () => {
        expect(skipsChecks({ formNoValidate: false })).toBe(false);
    });

    it('checks for a submit with no button, like form.requestSubmit()', () => {
        expect(skipsChecks(null)).toBe(false);
    });
});
