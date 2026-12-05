/**
 * Sets the value of an input or a text area as typing does. The native setter skips React's own copy of the value, so
 * the input event that the caller fires reaches onChange.
 */
export function setNativeValue(
    control: HTMLInputElement | HTMLTextAreaElement,
    value: string
): void {
    const prototype =
        control instanceof HTMLTextAreaElement
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(
        control,
        value
    );
}
