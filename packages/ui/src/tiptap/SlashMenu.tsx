import { useLayoutEffect, useRef } from 'react';
import type { SuggestionProps } from '@tiptap/suggestion';

import Text from '../components/Text/Text';
import ScrollArea from '../components/ScrollArea/ScrollArea';
import type { EditorCommand } from './commands';

/** What the slash menu shows: the plugin's props and the row that Enter chooses. */
export type SlashState = {
    props: SuggestionProps<EditorCommand, EditorCommand>;
    active: number;
};

type SlashMenuProps = {
    state: SlashState;
    /** The id of the list. Each row's id starts with it, for the editor's `aria-activedescendant`. */
    id: string;
    onActiveChange: (active: number) => void;
};

/** The id of a row of the slash menu, so the editor can point at the row that Enter chooses. */
export function rowId(listId: string, index: number): string {
    return `${listId}-${index}`;
}

/**
 * The menu of block commands that `/` opens. Focus stays in the text, so a person keeps typing to filter it, and the
 * arrow keys and Enter choose a row. The plugin places the list at the caret, and the list stays in the field's tree, so a Dialog around it keeps it usable.
 */
export default function SlashMenu({
    state,
    id,
    onActiveChange,
}: SlashMenuProps) {
    const listRef = useRef<HTMLDivElement | null>(null);
    const { props, active } = state;

    // The plugin places the list at the caret, and it moves the list again on a scroll or a resize.
    useLayoutEffect(() => {
        if (!listRef.current) return;
        return props.mount(listRef.current);
    }, [props]);

    // The chosen row stays in view while the arrow keys move through a list that scrolls.
    useLayoutEffect(() => {
        listRef.current
            ?.querySelector('[aria-selected="true"]')
            ?.scrollIntoView({ block: 'nearest' });
    }, [active]);

    return (
        <div
            ref={listRef}
            id={id}
            role="listbox"
            aria-label="Commands"
            className="slash-menu"
        >
            {/* The rows take no focus, because the text keeps it and the arrow keys move the choice. */}
            <ScrollArea focusable={false}>
                {props.items.length === 0 && (
                    <Text data-part="empty">No commands match</Text>
                )}
                {props.items.map((command, index) => {
                    const Icon = command.icon;
                    return (
                        <div
                            key={command.id}
                            id={rowId(id, index)}
                            role="option"
                            aria-selected={index === active}
                            data-part="row"
                            // A press keeps focus in the text, so the caret and the query stay.
                            onPointerDown={(event) => event.preventDefault()}
                            onPointerMove={() => onActiveChange(index)}
                            onClick={() => props.command(command)}
                        >
                            <Icon aria-hidden />
                            <Text inline>{command.label}</Text>
                        </div>
                    );
                })}
            </ScrollArea>
        </div>
    );
}
