import {
    lazy,
    Suspense,
    useId,
    useRef,
    useState,
    type ComponentProps,
    type PointerEvent,
} from 'react';
import type { Editor, JSONContent } from '@tiptap/core';
import clsx from 'clsx';

import type { LabelProps } from '../../helpers/label';
import Text from '../Text/Text';
import { stripDoc, stripMarkup } from '../Text/markup';

// Tiptap's editor is large, so it loads only when a RichTextArea shows.
const RichTextEditor = lazy(() => import('./RichTextEditor'));

type SharedProps = LabelProps &
    Omit<
        ComponentProps<'div'>,
        'children' | 'defaultValue' | 'placeholder' | 'aria-label'
    > & {
        /** The look: a box, or bare text that takes the typography around it, like an editable note. */
        variant?: 'boxed' | 'bare';
        /** Where the label sits: above the area, or in it, where it moves up for a value or focus. */
        labelPlacement?: 'above' | 'floating';
        /** The hint in the empty area. A floating label shows it only while the area has focus. */
        placeholder?: string | undefined;
        /** Shows the text with its formatting, with no editing, and keeps it focusable for copying. */
        readOnly?: boolean;
        disabled?: boolean;
    };

type DocProps = {
    /** How the value is written: as a Tiptap document, like a saved draft, or as markdown. */
    format?: 'doc';
    value?: JSONContent | undefined;
    defaultValue?: JSONContent | undefined;
    onValueChange?: ((value: JSONContent) => void) | undefined;
};

type MarkdownProps = {
    format: 'markdown';
    value?: string | undefined;
    defaultValue?: string | undefined;
    onValueChange?: ((value: string) => void) | undefined;
};

/** The props of RichTextArea. Text shows its value with the same formatting. */
export type RichTextAreaProps = SharedProps & (DocProps | MarkdownProps);

/**
 * An area for formatted text on Tiptap, where a person edits the result, not markdown. Keys like Ctrl+B and markdown
 * as it is typed, like `**bold**` or `- ` for a list, format the text. Links that can run code are removed.
 */
export default function RichTextArea(props: RichTextAreaProps) {
    const {
        label,
        variant = 'boxed',
        labelPlacement = 'above',
        placeholder,
        readOnly = false,
        disabled = false,
        format = 'doc',
        value,
        defaultValue,
        onValueChange: _onValueChange,
        className,
        ...rest
    } = props;
    const labelId = useId();
    const editorRef = useRef<Editor | null>(null);
    const initial = value ?? defaultValue;
    // The editor tells when the area empties, and until it loads the first value decides.
    const [empty, setEmpty] = useState(() => isBlank(initial));

    const hasLabel = label !== undefined;
    const isFloating = labelPlacement === 'floating';
    const editable = !readOnly && !disabled;
    const ariaLabel = 'aria-label' in props ? props['aria-label'] : undefined;
    const attributes: Record<string, string> = {
        // The editor shows its blocks with the typography of formatted Text, so reading and editing match.
        class: 'text',
        'data-format': 'doc',
        'data-part': 'control',
        role: 'textbox',
        'aria-multiline': 'true',
        ...(hasLabel
            ? { 'aria-labelledby': labelId }
            : { 'aria-label': ariaLabel ?? '' }),
        ...(placeholder !== undefined && {
            'aria-placeholder': placeholder,
            'data-placeholder': placeholder,
        }),
        ...(readOnly && { 'aria-readonly': 'true' }),
        // A read-only area can't be edited, so it needs a tab stop of its own to keep focus for copying.
        ...(readOnly && !disabled && { tabindex: '0' }),
        ...(disabled && { 'aria-disabled': 'true' }),
    };

    // Each format calls its own callback, so a markdown area never gets a document.
    const changeValue = (next: JSONContent | string) => {
        if (props.format === 'markdown') {
            if (typeof next === 'string') props.onValueChange?.(next);
            return;
        }
        if (typeof next !== 'string') props.onValueChange?.(next);
    };

    // A press outside the text, like on the label or the padding, puts the caret at the end.
    const focusValue = (event: PointerEvent<HTMLElement>) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest("[data-part='control']") || disabled) return;
        event.preventDefault();
        editorRef.current?.commands.focus('end');
    };

    let fallback = null;
    if (typeof initial === 'string') {
        fallback = <Text format="markdown">{initial}</Text>;
    } else if (initial !== undefined) {
        fallback = <Text doc={initial} />;
    }

    const labelNode = hasLabel && (
        <span id={labelId} data-part="label" onPointerDown={focusValue}>
            <Text inline>{label}</Text>
        </span>
    );
    let labelPlace: 'above' | 'floating' | undefined;
    if (hasLabel) labelPlace = isFloating ? 'floating' : 'above';

    return (
        <div
            {...rest}
            // The name belongs to the editable element, so the root never takes it.
            aria-label={undefined}
            className={clsx('rich-text-area', className)}
            data-variant={variant}
            data-label={labelPlace}
            data-empty={empty || undefined}
            data-readonly={readOnly || undefined}
            data-disabled={disabled || undefined}
        >
            {!isFloating && labelNode}
            <div data-part="box" onPointerDown={focusValue}>
                <div data-part="value">
                    <Suspense fallback={fallback}>
                        <RichTextEditor
                            format={format}
                            value={value}
                            defaultValue={defaultValue}
                            onValueChange={changeValue}
                            onEmptyChange={setEmpty}
                            editable={editable}
                            attributes={attributes}
                            editorRef={editorRef}
                        />
                    </Suspense>
                    {isFloating && labelNode}
                </div>
            </div>
        </div>
    );
}

function isBlank(value: JSONContent | string | undefined): boolean {
    if (value === undefined) return true;
    const words =
        typeof value === 'string'
            ? stripMarkup('markdown', value)
            : stripDoc(value);
    return words.trim() === '';
}
