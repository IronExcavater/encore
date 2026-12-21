import { useEffect } from 'react';

// theme.css paints this highlight with the colours of a real selection.
const HIGHLIGHT = 'held-selection';

/**
 * Shows `range` as chosen text, or as a caret when it is collapsed, while focus is somewhere else, like in a popover
 * that edits the text. The browser hides a real selection and caret when focus moves into a field, so this keeps
 * them in view. A null range shows nothing.
 */
export default function useHeldSelection(range: Range | null): void {
    useEffect(() => {
        if (!range) return;
        if (range.collapsed) return showCaret(range);
        if (!('highlights' in CSS)) return;
        // The check for CSS.highlights above guards this, and the compat rule can't see it.
        // oxlint-disable-next-line compat/compat
        CSS.highlights.set(HIGHLIGHT, new Highlight(range));
        return () => {
            CSS.highlights.delete(HIGHLIGHT);
        };
    }, [range]);
}

// A collapsed range has no text to paint, so a bar stands in for the caret, and theme.css styles it.
// ponytail: the bar ignores clipping, so a caret scrolled out of its scroll area still shows; clip it if that bites.
function showCaret(range: Range): () => void {
    const caret = document.createElement('div');
    caret.setAttribute('data-held-caret', '');
    caret.setAttribute('aria-hidden', 'true');
    const place = () => {
        const rect = measureCaret(range);
        caret.style.setProperty('--held-caret-x', `${rect.left}px`);
        caret.style.setProperty('--held-caret-y', `${rect.top}px`);
        caret.style.setProperty('--held-caret-height', `${rect.height}px`);
    };
    place();
    document.body.append(caret);
    // Any scroll can move the text, so the bar follows each one.
    addEventListener('scroll', place, { capture: true, passive: true });
    addEventListener('resize', place);
    return () => {
        removeEventListener('scroll', place, { capture: true });
        removeEventListener('resize', place);
        caret.remove();
    };
}

// A caret between two elements, like on an empty line, has no box, so the element beside it gives the place.
function measureCaret(range: Range): DOMRect {
    const rect = range.getBoundingClientRect();
    if (rect.height > 0) return rect;
    const { startContainer: node, startOffset: offset } = range;
    const element = node instanceof Element ? node : node.parentElement;
    if (!element) return rect;
    const before = node === element ? element.childNodes[offset - 1] : null;
    if (before instanceof Element) {
        const box = before.getBoundingClientRect();
        if (box.height > 0)
            return new DOMRect(box.right, box.top, 0, box.height);
    }
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const height = parseFloat(style.lineHeight) || box.height;
    const left =
        box.left +
        parseFloat(style.paddingLeft) +
        parseFloat(style.borderLeftWidth);
    const top =
        box.top +
        parseFloat(style.paddingTop) +
        parseFloat(style.borderTopWidth);
    return new DOMRect(left, top, 0, height);
}
