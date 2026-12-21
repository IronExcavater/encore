import { useEffect } from 'react';

// theme.css paints this highlight with the colours of a real selection.
const HIGHLIGHT = 'held-selection';

/**
 * Paints `range` as chosen text while focus is somewhere else, like in a popover that edits the text. The browser
 * clears a real selection when focus moves into a field, so this keeps the text marked. A null range paints nothing.
 */
export default function useHeldSelection(range: Range | null): void {
    useEffect(() => {
        if (!range || range.collapsed || !('highlights' in CSS)) return;
        // The check for CSS.highlights above guards this, and the compat rule can't see it.
        // oxlint-disable-next-line compat/compat
        CSS.highlights.set(HIGHLIGHT, new Highlight(range));
        return () => {
            CSS.highlights.delete(HIGHLIGHT);
        };
    }, [range]);
}
