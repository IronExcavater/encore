import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type FocusEvent,
    type RefObject,
} from 'react';
import { posToDOMRect, type Editor } from '@tiptap/core';
import type { EditorState } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';

import type { ToolbarItem } from './commands';
import EditorToolbar from './EditorToolbar';

/** The key of the floating menu's plugin, to show or hide the menu with a transaction. */
export const MENU_KEY = 'textFieldMenu';

const MENU_OPTIONS = {
    // A fixed box escapes a scroll area or a panel that clips, like the small popup.
    strategy: 'fixed',
    offset: 8,
    flip: true,
    shift: { padding: 8 },
} as const;

// A narrow box has no room after a long hint, so the menu goes under the line, not over the hint.
const LINE_FALLBACKS: ('bottom-start' | 'top-start')[] = [
    'bottom-start',
    'top-start',
];

// The menu sits above the chosen text, as a bubble menu does, and after the hint of an empty line, in the line.
const PLACEMENTS = {
    selection: { ...MENU_OPTIONS, placement: 'top-start' },
    line: {
        ...MENU_OPTIONS,
        placement: 'right',
        flip: { fallbackPlacements: LINE_FALLBACKS },
    },
} as const;

type ShowProps = {
    editor: Editor;
    element: HTMLElement;
    view: EditorView;
    state: EditorState;
};

// The menu shows for chosen text, like a bubble menu, and on an empty line, like a floating menu, but never in code.
function shouldShowMenu({ editor, element, view, state }: ShowProps): boolean {
    if (!editor.isEditable) return false;
    const active = document.activeElement;
    // A choice in a dropdown of the menu changes the text before focus comes back, so the menu stays.
    const focused =
        view.hasFocus() ||
        element.contains(active) ||
        (active !== null && isInMenuOf(element, active));
    if (!focused) return false;
    const { selection } = state;
    const { $from } = selection;
    if ($from.parent.type.spec.code) return false;
    if (!selection.empty) {
        return (
            state.doc.textBetween(selection.from, selection.to).trim() !== ''
        );
    }
    // An empty line of any type gets the menu, so it stays after a person picks the type of the line.
    return $from.parent.isTextblock && $from.parent.content.size === 0;
}

// The hint of an empty line is generated text, so the canvas measures it in the font of the line.
function measureHint(line: Element): number {
    const hint = line.getAttribute('data-placeholder');
    const context = document.createElement('canvas').getContext('2d');
    if (!hint || !context) return 0;
    const style = getComputedStyle(line, '::before');
    context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return context.measureText(hint).width;
}

// On an empty line the menu places itself after the hint, so it never covers the hint.
function findLineRect(editor: Editor) {
    const { view, state } = editor;
    const { from, empty } = state.selection;
    if (!empty) return null;
    const caret = posToDOMRect(view, from, from);
    const { node } = view.domAtPos(from);
    const width = node instanceof Element ? measureHint(node) : 0;
    const rect = new DOMRect(caret.left, caret.top, width, caret.height);
    return { getBoundingClientRect: () => rect, getClientRects: () => [rect] };
}

// A menu or the link popover of the toolbar sits in a portal, and the toolbar button that opens it names it.
function isInMenuOf(toolbar: HTMLElement, node: Node): boolean {
    const popup =
        node instanceof Element
            ? node.closest('[role="menu"], [role="dialog"]')
            : null;
    const trigger =
        document.getElementById(popup?.getAttribute('aria-labelledby') ?? '') ??
        document.querySelector(`[aria-controls="${popup?.id ?? ''}"]`);
    if (!popup || !trigger || popup.contains(trigger)) return false;
    // A submenu's trigger is a row of the menu before it, so the check follows the rows back to the toolbar.
    return toolbar.contains(trigger) || isInMenuOf(toolbar, trigger);
}

type FloatingMenuProps = {
    editor: Editor;
    /** Gets the toolbar in the menu, so Alt+F10 can move focus to it. */
    toolbarRef: RefObject<HTMLDivElement | null>;
    items: readonly ToolbarItem[];
    label: string;
    controls: string | undefined;
};

/** The floating menu of TextField's editor: one toolbar over a selection and beside an empty line. */
export default function FloatingMenu({
    editor,
    toolbarRef,
    items,
    label,
    controls,
}: FloatingMenuProps) {
    const menuRef = useRef<HTMLDivElement | null>(null);
    const place = useEditorState({
        editor,
        selector: ({ editor: current }) =>
            current.state.selection.empty ? 'line' : 'selection',
    });

    // Base UI lists the toolbar's buttons only while they are in the page, and the plugin adds the menu as it shows.
    const [shows, setShows] = useState(0);
    // The plugin sends new options with a transaction, so they change only with the place.
    const options = useMemo(
        () => ({
            ...PLACEMENTS[place],
            onShow: () => setShows((count) => count + 1),
            // ponytail: the plugin takes the menu out as it hides, so it goes back in and a closing dropdown keeps its place.
            onHide: () => {
                const menu = menuRef.current;
                if (menu && !editor.isDestroyed)
                    editor.view.dom.parentElement?.append(menu);
            },
        }),
        [editor, place]
    );

    // The plugin takes new options without a move, so the menu moves to its new place here.
    useEffect(() => {
        if (editor.isDestroyed) return;
        editor.view.dispatch(
            editor.state.tr
                .setMeta(MENU_KEY, 'updatePosition')
                .setMeta('addToHistory', false)
        );
    }, [editor, place]);

    // The plugin puts the menu in the tab order, and the toolbar inside it is the one stop that it needs.
    useEffect(() => {
        if (menuRef.current) menuRef.current.tabIndex = -1;
    }, []);

    // The plugin hides the menu only when the text loses focus, so focus that leaves the menu hides it too.
    const hideOnLeave = (event: FocusEvent<HTMLDivElement>) => {
        const next = event.relatedTarget;
        const stays =
            next instanceof Node &&
            (event.currentTarget.contains(next) ||
                editor.view.dom.contains(next) ||
                isInMenuOf(event.currentTarget, next));
        if (stays) return;
        editor.view.dispatch(editor.state.tr.setMeta(MENU_KEY, 'hide'));
    };

    return (
        <BubbleMenu
            ref={menuRef}
            editor={editor}
            pluginKey={MENU_KEY}
            shouldShow={shouldShowMenu}
            getReferencedVirtualElement={() => findLineRect(editor)}
            options={options}
            className="editor-menu"
        >
            <EditorToolbar
                // A new toolbar on each show registers its buttons in the page, so the arrow keys reach them.
                key={shows}
                ref={toolbarRef}
                editor={editor}
                items={items}
                label={label}
                aria-controls={controls}
                // The menu passes its own listeners on as native ones, so the toolbar inside it listens.
                onBlur={hideOnLeave}
            />
        </BubbleMenu>
    );
}
