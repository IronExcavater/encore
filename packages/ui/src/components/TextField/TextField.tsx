import {
    lazy,
    Suspense,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useState,
    type ComponentProps,
    type CSSProperties,
    type DOMAttributes,
    type FormEvent,
    type PointerEvent,
    type ReactElement,
    type ReactNode,
    type Ref,
} from 'react';
import type { Editor, JSONContent } from '@tiptap/core';
import clsx from 'clsx';

import { ErrorIcon } from '@encore/icons';

import type { LabelProps } from '../../helpers/label';
import { setNativeValue } from '../../helpers/nativeValue';
import { composeRefs } from '../../helpers/ref';
import type { EditorCommand, ToolbarItem } from '../../tiptap/commands';
import { stripDoc, stripMarkup } from '../../tiptap/plain';
import useField, { type FieldControl } from '../Field/useField';
import Notice from '../Notice/Notice';
import ScrollArea from '../ScrollArea/ScrollArea';
import Text from '../Text/Text';
import { useTextSettings } from '../TextProvider/TextProvider';
import Tooltip from '../Tooltip/Tooltip';
import TextFieldClear from './TextFieldClear';
import TextFieldCount from './TextFieldCount';
import TextFieldReveal from './TextFieldReveal';
import { TextFieldContext } from './useTextField';

// Tiptap's editor is large, so it loads only when a formatted TextField shows.
const RichEditor = lazy(() => import('../../tiptap/RichEditor'));

// Older browsers can't size a field to its content, so the script grows a text area there.
const SIZES_ITSELF =
    typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');
const NO_SCHEMES: readonly string[] = [];
const FORM_HANDLERS = ['onInvalid', 'onInvalidCapture'] as const;

// A press on these keeps its own action, and a press anywhere else in the box focuses the value.
const INTERACTIVE =
    "a, button, input, textarea, select, [tabindex], [contenteditable='true']";

type SharedProps = LabelProps & {
    /** The look: a box, or bare text that takes the typography around it, like an editable title. */
    variant?: 'boxed' | 'bare';
    /** Where the label sits: above the field, or in it, where it moves up for a value or focus. */
    labelPlacement?: 'above' | 'floating';
    /** The height and the text size of a boxed field. */
    size?: 'small' | 'medium' | 'large';
    /** What sits before the value, like an icon, `https://` or a Button. A Button takes the size of the slot. */
    start?: ReactNode;
    /** What sits after the value, like `seconds`, TextField.Clear or TextField.Count. */
    end?: ReactNode;
    /** The input or the text area. A formatted field gives the hidden text area that a form sends. */
    ref?: Ref<FieldControl> | undefined;
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

type NativeOmit = 'size' | 'className' | 'style' | 'children' | 'ref';

type SingleLineProps = SharedProps &
    Omit<ComponentProps<'input'>, NativeOmit | 'aria-label'> & {
        /** How the value is written: plain text, or formatted text as markdown or a Tiptap document. */
        format?: 'plain';
        multiline?: false;
        maxRows?: undefined;
    };

type MultilineProps = SharedProps &
    Omit<ComponentProps<'textarea'>, NativeOmit | 'aria-label'> & {
        format?: 'plain';
        /** Shows a text area for more than one line. It grows with its lines. */
        multiline: true;
        /** The most lines that show before the text area scrolls. */
        maxRows?: number | undefined;
    };

type RichNativeOmit =
    | NativeOmit
    | 'aria-label'
    | 'value'
    | 'defaultValue'
    | 'onChange'
    | 'onInput'
    | 'minLength'
    | 'cols'
    | 'wrap'
    | Exclude<keyof DOMAttributes<HTMLTextAreaElement>, FormHandler>;

// The browser checks the form's text area, so the handlers of its checks stay on it.
type FormHandler = (typeof FORM_HANDLERS)[number];

// A person edits the text in a div, so the handlers get its events, and the value comes from onValueChange.
type EditorHandlers = Omit<
    DOMAttributes<HTMLDivElement>,
    | 'children'
    | 'dangerouslySetInnerHTML'
    | 'onChange'
    | 'onInput'
    | FormHandler
>;

type RichSharedProps = SharedProps &
    Omit<ComponentProps<'textarea'>, RichNativeOmit> &
    EditorHandlers & {
        multiline?: undefined;
        /** The most lines that show before the text scrolls. */
        maxRows?: number | undefined;
        /** The formatting menu: a toolbar above the text, a menu by the selection and on empty lines, or none. */
        menu?: 'fixed' | 'floating' | 'none';
        /** The buttons, menus and lines of the formatting menu, like `[TEXT_STYLE, BOLD, 'link']` from `@encore/ui/editorCommands`. */
        toolbar?: readonly ToolbarItem[] | undefined;
        /** Opens a menu of commands, like a heading or a list, when a person types `/`. A list replaces the default commands. */
        slashCommands?: boolean | readonly EditorCommand[];
    };

type MarkdownProps = RichSharedProps & {
    format: 'markdown';
    value?: string | undefined;
    defaultValue?: string | undefined;
    onValueChange?: ((value: string) => void) | undefined;
};

type DocProps = RichSharedProps & {
    format: 'doc';
    value?: JSONContent | undefined;
    defaultValue?: JSONContent | undefined;
    onValueChange?: ((value: JSONContent) => void) | undefined;
};

/**
 * The props of TextField. The native props, like `name`, `required` and `maxLength`, go to the input or text area. A
 * formatted field sends markdown, or its document as JSON, and Text shows its value with the same formatting.
 */
export type TextFieldProps =
    SingleLineProps | MultilineProps | MarkdownProps | DocProps;

/**
 * A field for text on one line or many, with a label, slots before and after the value, and the parts
 * TextField.Clear, TextField.Reveal and TextField.Count. In a Field, it shows the description and the errors. With a
 * `format` of `markdown` or `doc`, a person formats the text with a menu, keys like Ctrl+B, markdown as they type, and
 * `/` commands. Links that can run code are removed.
 */
function TextField({
    label,
    variant = 'boxed',
    labelPlacement = 'above',
    size = 'medium',
    start,
    end,
    maxRows,
    ref,
    className,
    style,
    ...control
}: TextFieldProps) {
    const field = useField();
    const linkSchemes = useTextSettings()?.linkSchemes ?? NO_SCHEMES;
    const fallbackId = useId();
    const labelId = useId();
    const editorId = useId();
    const isRich = control.format === 'markdown' || control.format === 'doc';
    const richInitial = isRichProps(control)
        ? (control.value ?? control.defaultValue)
        : undefined;
    const [element, setElement] = useState<FieldControl | null>(null);
    const [editor, setEditor] = useState<Editor | null>(null);
    const [typed, setTyped] = useState(() =>
        isRich ? '' : String(control.defaultValue ?? '')
    );
    // A formatted field shows the words of its first value until the editor loads and counts its own text.
    const [richText, setRichText] = useState(() => wordsOf(richInitial));
    // The form resets to the first value, as the editor does, unless the app keeps the value.
    const [richFirst] = useState(richInitial);
    // A disabled fieldset disables the text area but not the editor, so the field watches the fieldsets around it.
    const [inheritsDisabled, setInheritsDisabled] = useState(false);
    const [revealed, setRevealed] = useState(false);
    const [tipOpen, setTipOpen] = useState(false);
    const registerControl = field?.registerControl;
    // The field keeps the element for its parts and its Field, and the caller's ref still gets it.
    const controlRef = useMemo(
        () => composeRefs<FieldControl>(setElement, registerControl, ref),
        [registerControl, ref]
    );

    let value = typed;
    if (isRich) value = richText;
    else if (control.value !== undefined) value = String(control.value);
    const id = control.id ?? field?.controlId ?? fallbackId;
    const hasLabel = label !== undefined;
    const isFloating = labelPlacement === 'floating';
    const description = field?.description;
    const hasDescription = description !== undefined && description !== null;
    // An inline description reads on from the label, so a floating label or an aria-label puts it under the box.
    const isDescriptionInline = hasLabel && !isFloating;
    // A Field with a Field.Rules shows the error there, so only a Field without one uses the tooltip.
    const showsTip = Boolean(
        field && !field.hasRules && field.invalid && field.error
    );
    // A consumer can mark the control invalid too, like for a name the server refused.
    const ariaInvalid = control['aria-invalid'];
    const isInvalid =
        field?.invalid === true ||
        (ariaInvalid !== undefined &&
            ariaInvalid !== false &&
            ariaInvalid !== 'false');
    const describedBy = joinIds(
        control['aria-describedby'],
        hasDescription && field?.descriptionId,
        field?.hasRules && field.rulesId,
        showsTip && field?.errorId
    );

    // A form reset puts the first value back with no input event, and only after the reset event, so a timer reads it.
    useEffect(() => {
        const form = element?.form;
        if (!element || !form || isRich) return;

        let timer = 0;
        const readValue = () => {
            clearTimeout(timer);
            timer = window.setTimeout(() => setTyped(element.value));
        };
        form.addEventListener('reset', readValue);
        return () => {
            clearTimeout(timer);
            form.removeEventListener('reset', readValue);
        };
    }, [element, isRich]);

    const isDisabled = Boolean(control.disabled);
    useEffect(() => {
        if (!isRich || !(element instanceof HTMLTextAreaElement)) return;
        // The text area's own disabled prop also matches :disabled, so only a field that is on reads a fieldset.
        const read = () =>
            setInheritsDisabled(!isDisabled && element.matches(':disabled'));
        read();
        const observer = new MutationObserver(read);
        let fieldset = element.closest('fieldset');
        while (fieldset) {
            observer.observe(fieldset, { attributeFilter: ['disabled'] });
            fieldset = fieldset.parentElement?.closest('fieldset') ?? null;
        }
        return () => observer.disconnect();
    }, [element, isRich, isDisabled]);

    const recheck = field?.recheck;
    const inputLimits =
        control.multiline || isRich
            ? ''
            : [
                  control.type,
                  control.pattern,
                  control.min,
                  control.max,
                  control.step,
              ].join(' ');
    const minLength = isRich ? undefined : control.minLength;
    // A value or a limit from the app fires no input event, so the Field checks again after the render.
    useEffect(
        () => recheck?.(),
        [
            recheck,
            control.value,
            control.required,
            minLength,
            control.maxLength,
            inputLimits,
        ]
    );

    // Without field-sizing, a text area keeps its first height, so the script sets the height of its lines.
    useLayoutEffect(() => {
        if (SIZES_ITSELF || isRich) return;
        if (!(element instanceof HTMLTextAreaElement)) return;
        fitHeight(element);
    }, [element, value, isRich]);

    // A narrower text area wraps its text onto more lines, so a new width fits the height again.
    useEffect(() => {
        if (SIZES_ITSELF || isRich) return;
        if (!(element instanceof HTMLTextAreaElement)) return;
        let width = element.clientWidth;
        const observer = new ResizeObserver(() => {
            if (element.clientWidth === width) return;
            width = element.clientWidth;
            fitHeight(element);
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, [element, isRich]);

    const context = useMemo(() => {
        let clear: (() => void) | null = null;
        if (isRich && editor) {
            clear = () => editor.chain().clearContent(true).focus().run();
        } else if (!isRich && element) {
            clear = () => {
                setNativeValue(element, '');
                element.dispatchEvent(new Event('input', { bubbles: true }));
                element.focus();
            };
        }
        return {
            value,
            clear,
            maxLength: control.maxLength,
            editable:
                !control.disabled && !inheritsDisabled && !control.readOnly,
            revealed,
            setRevealed,
        };
    }, [
        isRich,
        editor,
        element,
        value,
        control.maxLength,
        control.disabled,
        inheritsDisabled,
        control.readOnly,
        revealed,
    ]);

    const track = (event: FormEvent<FieldControl>) =>
        setTyped(event.currentTarget.value);
    const shared = {
        id,
        ref: controlRef,
        'data-part': 'control',
        // An error from elsewhere, like the server, keeps its aria-invalid unless the Field finds an error too.
        'aria-invalid': field?.invalid || control['aria-invalid'],
        'aria-describedby': describedBy,
        // The floating label moves with :placeholder-shown, which needs a placeholder.
        placeholder: control.placeholder ?? (isFloating ? ' ' : undefined),
    };

    const focusValue = (event: PointerEvent<HTMLDivElement>) => {
        // A part that keeps the caret itself, like a row of the slash menu, prevents the press first.
        if (event.defaultPrevented) return;
        const target = event.target;
        if (!(target instanceof Element) || target.closest(INTERACTIVE)) return;
        event.preventDefault();
        // A press between the toolbar's buttons keeps the caret and the chosen text.
        if (target.closest('.editor-toolbar')) return;
        if (editor) editor.commands.focus('end');
        else element?.focus();
    };

    const descriptionNode = hasDescription && (
        <Text
            inline={isDescriptionInline}
            data-part="description"
            id={field?.descriptionId}
            // In the label, the description stays out of the name, and aria-describedby still reads it.
            aria-hidden={isDescriptionInline || undefined}
        >
            {description}
        </Text>
    );
    const labelNode = hasLabel && (
        <label data-part="label" id={labelId} htmlFor={id}>
            <Text inline>{label}</Text>
            {isDescriptionInline && descriptionNode && <> {descriptionNode}</>}
        </label>
    );

    let input: ReactElement;
    if (control.format === 'markdown' || control.format === 'doc') {
        const {
            format,
            value: richValue,
            defaultValue,
            onValueChange: _onValueChange,
            menu = 'floating',
            toolbar,
            slashCommands = true,
            placeholder,
            readOnly = false,
            disabled: ownDisabled = false,
            required = false,
            maxLength,
            spellCheck,
            autoCapitalize,
            autoCorrect,
            inputMode,
            enterKeyHint,
            lang,
            dir,
            tabIndex,
            autoFocus = false,
            multiline: _multiline,
            rows: _rows,
            'aria-describedby': _describedBy,
            'aria-invalid': _invalid,
            ...rest
        } = control;
        const { handlers, others } = splitHandlers(rest);
        // The text area keeps only its own prop, so it can tell when a fieldset turns it off.
        const disabled = ownDisabled || inheritsDisabled;
        const ariaLabel = 'aria-label' in control ? control['aria-label'] : '';
        const attributes: Record<string, string> = {
            id: editorId,
            // The editor shows its blocks with the typography of formatted Text, so reading and editing match.
            class: 'text',
            'data-format': 'doc',
            'data-part': 'control',
            role: 'textbox',
            'aria-multiline': 'true',
            ...(hasLabel
                ? { 'aria-labelledby': labelId }
                : { 'aria-label': ariaLabel ?? '' }),
            ...(describedBy && { 'aria-describedby': describedBy }),
            ...(isInvalid && { 'aria-invalid': 'true' }),
            ...(required && { 'aria-required': 'true' }),
            ...(placeholder !== undefined && {
                'aria-placeholder': placeholder,
            }),
            ...(slashCommands && { 'aria-autocomplete': 'list' }),
            ...(readOnly && { 'aria-readonly': 'true' }),
            // A read-only editor can't be edited, so it needs a tab stop of its own to keep focus for copying.
            ...(readOnly && !disabled && { tabindex: '0' }),
            ...(disabled && { 'aria-disabled': 'true' }),
            // A person types in the editor, so the props that change typing or focus go there, not to the text area.
            ...toAttributes({
                spellcheck: spellCheck,
                autocapitalize: autoCapitalize,
                autocorrect: autoCorrect,
                inputmode: inputMode,
                enterkeyhint: enterKeyHint,
                lang,
                dir,
                tabindex: tabIndex,
            }),
        };
        const initial = richValue ?? defaultValue;
        let fallback: ReactNode = null;
        if (typeof initial === 'string') {
            fallback = <Text format="markdown">{initial}</Text>;
        } else if (initial !== undefined) {
            fallback = <Text doc={initial} />;
        }
        // Each format calls its own callback, so a markdown field never gets a document.
        const changeValue = (next: JSONContent | string) => {
            if (control.format === 'markdown') {
                if (typeof next === 'string') control.onValueChange?.(next);
                return;
            }
            if (typeof next !== 'string') control.onValueChange?.(next);
        };

        input = (
            <>
                {/* The text area is the Field's control and the form's value, and focus on it goes to the text. */}
                <textarea
                    {...others}
                    ref={controlRef}
                    id={id}
                    required={required}
                    readOnly={readOnly}
                    disabled={ownDisabled}
                    maxLength={maxLength}
                    defaultValue={toFormValue(richValue ?? richFirst)}
                    data-part="form-value"
                    tabIndex={-1}
                    aria-hidden
                    onFocus={() => editor?.commands.focus('end')}
                />
                <Suspense
                    fallback={
                        <div data-part="editor">
                            {fallback}
                            {isFloating && labelNode}
                        </div>
                    }
                >
                    <RichEditor
                        format={format}
                        value={richValue}
                        defaultValue={defaultValue}
                        onValueChange={changeValue}
                        onTextChange={setRichText}
                        onEditorChange={setEditor}
                        control={
                            element instanceof HTMLTextAreaElement
                                ? element
                                : null
                        }
                        editable={!readOnly && !disabled}
                        attributes={attributes}
                        placeholder={placeholder}
                        maxLength={maxLength}
                        menu={menu}
                        toolbar={toolbar}
                        slashCommands={slashCommands}
                        menuLabel="Formatting"
                        handlers={handlers}
                        linkSchemes={linkSchemes}
                        autoFocus={autoFocus}
                    >
                        {isFloating && labelNode}
                    </RichEditor>
                </Suspense>
            </>
        );
    } else if (control.multiline) {
        const {
            format: _format,
            multiline: _multiline,
            rows = 2,
            onInput,
            ...rest
        } = control;
        // The text area grows with its lines, and the scroll area scrolls them past the most rows.
        input = (
            <ScrollArea
                focusable={false}
                // Lines that don't wrap can be wider than the field, so they scroll sideways too.
                orientation={rest.wrap === 'off' ? 'both' : 'vertical'}
                data-part="scroller"
            >
                <textarea
                    {...rest}
                    {...shared}
                    rows={rows}
                    onInput={(event) => {
                        track(event);
                        onInput?.(event);
                    }}
                />
            </ScrollArea>
        );
    } else {
        const {
            format: _format,
            multiline: _multiline,
            type = 'text',
            onInput,
            ...rest
        } = control;
        input = (
            <input
                {...rest}
                {...shared}
                type={revealed ? 'text' : type}
                onInput={(event) => {
                    track(event);
                    onInput?.(event);
                }}
            />
        );
    }

    const box = (
        <div data-part="box" onPointerDown={focusValue}>
            {start !== undefined && <span data-part="start">{start}</span>}
            <span data-part="value">
                {input}
                {isFloating && !isRich && labelNode}
            </span>
            {/* The control already says it is invalid, so the icon is only a picture. */}
            {isInvalid && (
                <span data-part="status" aria-hidden>
                    <ErrorIcon />
                </span>
            )}
            {end !== undefined && <span data-part="end">{end}</span>}
        </div>
    );
    let labelPlace: 'above' | 'floating' | undefined;
    if (hasLabel) labelPlace = isFloating ? 'floating' : 'above';
    const isMultiline = control.multiline || isRich;
    let rows: number | undefined;
    if (control.multiline) rows = control.rows ?? 2;
    else if (isRich) rows = control.rows ?? 3;

    return (
        <TextFieldContext value={context}>
            <div
                className={clsx('text-field', className)}
                style={{
                    '--text-field-rows': rows,
                    '--text-field-max-rows': maxRows,
                    ...style,
                }}
                data-variant={variant}
                data-size={size}
                data-label={labelPlace}
                data-multiline={isMultiline || undefined}
                data-format={isRich ? control.format : undefined}
                data-empty={(isRich && richText === '') || undefined}
            >
                {!isFloating && labelNode}
                {field ? (
                    <Tooltip
                        // The error looks the same as an error under a field, and the hidden copy below reads it out.
                        label={
                            <Notice
                                tone="negative"
                                role="none"
                                render={<span />}
                            >
                                {field.error}
                            </Notice>
                        }
                        open={showsTip && tipOpen}
                        onOpenChange={setTipOpen}
                        // A click into the field starts the fix, so the error stays in view.
                        closeOnClick={false}
                    >
                        {box}
                    </Tooltip>
                ) : (
                    box
                )}
                {!isDescriptionInline && descriptionNode}
                {/* The tooltip only shows, so a screen reader reads the same error from here. */}
                {showsTip && (
                    <span id={field?.errorId} hidden>
                        {field?.error}
                    </span>
                )}
            </div>
        </TextFieldContext>
    );
}

TextField.Clear = TextFieldClear;
TextField.Reveal = TextFieldReveal;
TextField.Count = TextFieldCount;

export default TextField;

function joinIds(
    ...ids: (string | false | null | undefined)[]
): string | undefined {
    const joined = ids.filter(Boolean).join(' ');
    return joined === '' ? undefined : joined;
}

function fitHeight(element: HTMLTextAreaElement) {
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
    if (element.wrap !== 'off') return;
    // Lines that don't wrap set the width too, so the scroll area scrolls them sideways.
    element.style.width = '0';
    element.style.width = `${element.scrollWidth}px`;
}

// The words of a value with no formats, to count and to tell whether the field is empty before the editor loads.
function wordsOf(value: JSONContent | string | undefined): string {
    if (value === undefined) return '';
    return typeof value === 'string'
        ? stripMarkup('markdown', value)
        : stripDoc(value);
}

function isRichProps(
    props: Omit<TextFieldProps, keyof SharedProps>
): props is Omit<MarkdownProps | DocProps, keyof SharedProps> {
    return props.format === 'markdown' || props.format === 'doc';
}

// The form sends markdown, or the document as JSON, and an empty value sends nothing, so `required` works.
function toFormValue(value: JSONContent | string | undefined): string {
    if (wordsOf(value).trim() === '') return '';
    return typeof value === 'string' ? value : JSON.stringify(value);
}

// Event handlers listen around the text that a person edits, and the other props go to the form's text area.
type HandlerKey<T> = Exclude<Extract<keyof T, `on${string}`>, FormHandler>;

function splitHandlers<T extends object>(props: T) {
    const entries = Object.entries(props);
    const isHandler = ([key]: [string, unknown]) =>
        /^on[A-Z]/.test(key) && !FORM_HANDLERS.some((name) => name === key);
    // Object.fromEntries loses the keys, so the types say which half each key is in.
    return {
        handlers: Object.fromEntries(entries.filter(isHandler)) as Pick<
            T,
            HandlerKey<T>
        >,
        others: Object.fromEntries(
            entries.filter((entry) => !isHandler(entry))
        ) as Omit<T, HandlerKey<T>>,
    };
}

// The editor takes its attributes as text, and a prop that the consumer leaves out stays out.
function toAttributes(
    props: Record<string, string | number | boolean | undefined>
): Record<string, string> {
    const set = Object.entries(props).filter(
        ([, value]) => value !== undefined
    );
    return Object.fromEntries(set.map(([key, value]) => [key, String(value)]));
}
