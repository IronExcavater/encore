import {
    useEffect,
    useMemo,
    useRef,
    useState,
    type FocusEvent,
    type RefObject,
} from 'react';
import type { Editor } from '@tiptap/core';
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

// The menu sits above the chosen text, as a bubble menu does, and beside an empty line, as a floating menu does.
const PLACEMENTS = {
    selection: { ...MENU_OPTIONS, placement: 'top-start' },
    line: { ...MENU_OPTIONS, placement: 'right' },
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
    const focused = view.hasFocus() || element.contains(document.activeElement);
    if (!focused) return false;
    const { selection } = state;
    const { $from } = selection;
    if ($from.parent.type.spec.code) return false;
    if (!selection.empty) {
        return (
            state.doc.textBetween(selection.from, selection.to).trim() !== ''
        );
    }
    // Only an empty line at the top level gets the menu, so a new list item stays quiet.
    return (
        $from.depth === 1 &&
        $from.parent.type.name === 'paragraph' &&
        $from.parent.content.size === 0
    );
}

// A menu of the toolbar sits in a portal, and its popup names the toolbar button that opens it.
function isInMenuOf(toolbar: HTMLElement, node: Node): boolean {
    const popup =
        node instanceof Element ? node.closest('[role="menu"]') : null;
    const trigger = document.getElementById(
        popup?.getAttribute('aria-labelledby') ?? ''
    );
    return trigger !== null && toolbar.contains(trigger);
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
    // The plugin compares the options by identity, and new options hide the menu, so they change only with the place.
    const options = useMemo(
        () => ({
            ...PLACEMENTS[place],
            onShow: () => setShows((count) => count + 1),
        }),
        [place]
    );

    // New options hide the menu until the next transaction, so an empty one shows it again at its new place.
    useEffect(() => {
        if (editor.isDestroyed) return;
        editor.view.dispatch(editor.state.tr.setMeta('addToHistory', false));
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
