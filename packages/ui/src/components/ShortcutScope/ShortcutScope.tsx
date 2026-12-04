import {
    createContext,
    use,
    useEffect,
    useEffectEvent,
    useState,
    type ComponentProps,
    type KeyboardEvent as ReactKeyboardEvent,
    type ReactElement,
} from 'react';
import { useRender } from '@base-ui/react/use-render';
import clsx from 'clsx';

import {
    isApplePlatform,
    isReservedShortcut,
    matchesShortcut,
    parseShortcut,
    readPlatform,
    type ParsedShortcut,
} from '../../helpers/shortcut';

// Input types that take no typed text, so a shortcut still fires in them.
const NON_TEXT_INPUTS = new Set([
    'button',
    'checkbox',
    'color',
    'file',
    'image',
    'radio',
    'range',
    'reset',
    'submit',
]);

type Entry = {
    shortcut: ParsedShortcut;
    inFields: boolean;
    run: (event: KeyboardEvent) => void;
};

const ScopeContext = createContext<Set<Entry> | null>(null);

export type ShortcutScopeProps = ComponentProps<'div'> & {
    /** Another element to render, like `<li />` for one row of a list. */
    render?: ReactElement | undefined;
};

export type ShortcutOptions = {
    /** Whether the shortcut works. */
    enabled?: boolean | undefined;
    /** Whether the shortcut also fires while a person types in a field, like `mod+s` in a lyrics editor. */
    inFields?: boolean | undefined;
};

/**
 * An area that owns keyboard shortcuts, for `useShortcut` inside it. A shortcut works while focus is in its scope, and
 * the innermost scope wins. The outermost scope covers the whole page, so put one at the root of the app.
 */
export default function ShortcutScope({
    render,
    className,
    onKeyDown,
    ...props
}: ShortcutScopeProps) {
    const parent = use(ScopeContext);
    const [entries] = useState(() => new Set<Entry>());
    const isRoot = parent === null;

    // The root also gets keys while focus is on the body, outside every element of the app.
    useEffect(() => {
        if (!isRoot) return;
        const runRoot = (event: KeyboardEvent) => runShortcut(entries, event);
        document.addEventListener('keydown', runRoot);
        return () => document.removeEventListener('keydown', runRoot);
    }, [isRoot, entries]);

    const element = useRender({
        render,
        defaultTagName: 'div',
        props: {
            ...props,
            className: clsx('shortcut-scope', className),
            // React events pass through portals, so a scope also covers its open menus and popovers.
            onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => {
                onKeyDown?.(event);
                if (!isRoot) runShortcut(entries, event.nativeEvent);
            },
        },
    });
    return <ScopeContext value={entries}>{element}</ScopeContext>;
}

/**
 * Calls `handler` when a person presses `shortcut`, like `mod+s`, while focus is in the nearest ShortcutScope. `mod`
 * is ⌘ on Apple systems and Ctrl on others. A shortcut that the browser keeps, like `mod+t`, never fires.
 */
export function useShortcut(
    shortcut: string,
    handler: (event: KeyboardEvent) => void,
    { enabled = true, inFields = false }: ShortcutOptions = {}
): void {
    const entries = use(ScopeContext);
    if (!entries) {
        throw new Error('useShortcut needs a ShortcutScope around it.');
    }
    const run = useEffectEvent(handler);

    useEffect(() => {
        if (!enabled) return;
        const isApple = isApplePlatform(readPlatform());
        const parsed = parseShortcut(shortcut, isApple);
        if (isReservedShortcut(parsed, isApple)) {
            if (process.env.NODE_ENV !== 'production') {
                console.warn(
                    `useShortcut ignores ${shortcut}, because the browser keeps it for its tabs and windows.`
                );
            }
            return;
        }
        const entry = { shortcut: parsed, inFields, run };
        entries.add(entry);
        return () => {
            entries.delete(entry);
        };
    }, [entries, shortcut, enabled, inFields]);
}

// The first shortcut of the scope that matches runs, and takes the key from the outer scopes and the browser.
function runShortcut(entries: Set<Entry>, event: KeyboardEvent) {
    // A key that a control or an inner scope took, or that an IME composes, isn't a shortcut.
    if (event.defaultPrevented || event.isComposing) return;
    const isTyping = isEditable(event.target);
    for (const entry of entries) {
        if (isTyping && !entry.inFields) continue;
        if (!matchesShortcut(event, entry.shortcut)) continue;
        event.preventDefault();
        entry.run(event);
        return;
    }
}

function isEditable(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    if (target instanceof HTMLInputElement) {
        return !NON_TEXT_INPUTS.has(target.type);
    }
    return (
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
    );
}
