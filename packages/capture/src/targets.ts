/** The parts of an element that its identifier uses. An `Element` has all of them. */
export type ElementLike = {
    tagName: string;
    id: string;
    getAttribute(name: string): string | null;
    classList: Iterable<string>;
};

/** The popups that the recorder tracks, with `dialog` because a native one has no role attribute. */
export const POPUP_SELECTOR = [
    'dialog',
    '[role=menu]',
    '[role=dialog]',
    '[role=listbox]',
    '[role=tooltip]',
    '[role=alertdialog]',
    '[popover]',
].join(', ');

const INTERACTIVE = [
    'a[href]',
    'button',
    'input',
    'select',
    'textarea',
    'summary',
    '[role=button]',
    '[role=menuitem]',
    '[role=tab]',
    '[role=option]',
    '[role=checkbox]',
    '[role=switch]',
    '[tabindex]',
].join(', ');

/**
 * Names an element by its tag, `#id`, `[role]`, `[data-testid]` and first two classes, like `div[role=menu].menu-popup`.
 * It never reads the element's text, so a session keeps no page text.
 */
export function describeElement(element: ElementLike): string {
    const role = element.getAttribute('role');
    const testId = element.getAttribute('data-testid');
    const classes = [...element.classList].slice(0, 2);
    return [
        element.tagName.toLowerCase(),
        element.id ? `#${element.id}` : '',
        role ? `[role=${role}]` : '',
        testId ? `[data-testid=${testId}]` : '',
        ...classes.map((name) => `.${name}`),
    ].join('');
}

/** Whether an element is a popup that the recorder tracks when it appears. */
export function isPopup(element: Element): boolean {
    return element.matches(POPUP_SELECTOR);
}

/** The element itself, or its nearest ancestor, that a person can click or focus. */
export function findInteractive(element: Element): Element | null {
    return element.closest(INTERACTIVE);
}
