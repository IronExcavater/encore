import { expect, it } from 'vitest';

import { describeElement } from './targets';

// Node has no DOM, so the tests describe plain objects with the parts of an element that matter.
function element(
    tagName: string,
    attributes: Record<string, string>,
    classes: string[] = [],
    id = ''
) {
    return {
        tagName,
        id,
        classList: classes,
        getAttribute: (name: string) => attributes[name] ?? null,
    };
}

it('describes a menu by its tag, role and first two classes', () => {
    expect(
        describeElement(
            element('DIV', { role: 'menu' }, ['menu-popup', 'floating', 'open'])
        )
    ).toBe('div[role=menu].menu-popup.floating');
});

it('describes a button by its id and test ID', () => {
    expect(
        describeElement(
            element('BUTTON', { 'data-testid': 'save-button' }, [], 'save')
        )
    ).toBe('button#save[data-testid=save-button]');
});

it('describes a plain element by its tag alone', () => {
    expect(describeElement(element('SPAN', {}))).toBe('span');
});
