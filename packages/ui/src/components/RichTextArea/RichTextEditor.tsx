import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import type { Editor, JSONContent } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';

import {
    parseMarkdown,
    removeUnsafeLinks,
    serializeMarkdown,
    TEXT_EXTENSIONS,
} from '../Text/FormattedText';

// Everything that needs the Tiptap editor lives in this module, so RichTextArea loads it as one lazy chunk.

type RichTextValue = JSONContent | string;

type RichTextEditorProps = {
    format: 'doc' | 'markdown';
    value: RichTextValue | undefined;
    defaultValue: RichTextValue | undefined;
    onValueChange: (value: RichTextValue) => void;
    onEmptyChange: (empty: boolean) => void;
    editable: boolean;
    /** The attributes of the editable element, like its role and its name. */
    attributes: Record<string, string>;
    editorRef: RefObject<Editor | null>;
};

/** The Tiptap editor of RichTextArea, with the extensions that Text reads. */
export default function RichTextEditor({
    format,
    value,
    defaultValue,
    onValueChange,
    onEmptyChange,
    editable,
    attributes,
    editorRef,
}: RichTextEditorProps) {
    // The editor keeps its first callbacks, so it reads the latest ones from refs.
    const latest = useRef({ format, onValueChange, onEmptyChange });
    useLayoutEffect(() => {
        latest.current = { format, onValueChange, onEmptyChange };
    });

    const editor = useEditor({
        extensions: TEXT_EXTENSIONS,
        content: toDoc(value ?? defaultValue),
        editable,
        editorProps: { attributes },
        shouldRerenderOnTransaction: false,
        onUpdate: ({ editor: changed }) => {
            latest.current.onValueChange(
                readValue(changed, latest.current.format)
            );
        },
        // A transaction also comes from a new value of the app, which fires no update.
        onTransaction: ({ editor: changed }) => {
            latest.current.onEmptyChange(changed.isEmpty);
        },
    });

    useEffect(() => {
        editorRef.current = editor;
        return () => {
            editorRef.current = null;
        };
    }, [editor, editorRef]);

    useEffect(() => {
        editor.setEditable(editable, false);
    }, [editor, editable]);

    // The attributes are a new object on each render, so their text decides when they changed.
    const attributesKey = JSON.stringify(attributes);
    useEffect(() => {
        const next: Record<string, string> = JSON.parse(attributesKey);
        editor.setOptions({ editorProps: { attributes: next } });
    }, [editor, attributesKey]);

    // A value from the app replaces the content, unless it is the value that the editor just sent.
    useEffect(() => {
        if (value === undefined) return;
        if (isSameValue(readValue(editor, format), value)) return;
        editor.commands.setContent(toDoc(value), { emitUpdate: false });
    }, [editor, format, value]);

    return <EditorContent editor={editor} data-part="editor" />;
}

function toDoc(value: RichTextValue | undefined): JSONContent | null {
    if (value === undefined) return null;
    const doc = typeof value === 'string' ? parseMarkdown(value) : value;
    return removeUnsafeLinks(doc);
}

function readValue(editor: Editor, format: 'doc' | 'markdown'): RichTextValue {
    const doc = editor.getJSON();
    return format === 'markdown' ? serializeMarkdown(doc) : doc;
}

function isSameValue(current: RichTextValue, next: RichTextValue): boolean {
    if (typeof current === 'string' || typeof next === 'string') {
        return current === next;
    }
    return JSON.stringify(current) === JSON.stringify(next);
}
