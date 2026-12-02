import {
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useState,
    type ComponentProps,
    type CSSProperties,
    type FormEvent,
    type PointerEvent,
    type ReactElement,
    type ReactNode,
    type Ref,
} from 'react';
import clsx from 'clsx';

import { ErrorIcon } from '@encore/icons';

import type { LabelProps } from '../../helpers/label';
import { composeRefs } from '../../helpers/ref';
import useField, { type FieldControl } from '../Field/useField';
import Text from '../Text/Text';
import Tooltip from '../Tooltip/Tooltip';
import TextFieldClear from './TextFieldClear';
import TextFieldCount from './TextFieldCount';
import TextFieldReveal from './TextFieldReveal';
import { TextFieldContext } from './useTextField';

// Older browsers can't size a field to its content, so the script grows a text area there.
const SIZES_ITSELF =
    typeof CSS !== 'undefined' && CSS.supports('field-sizing', 'content');
// A press on these keeps its own action, and a press anywhere else in the box focuses the value.
const INTERACTIVE = 'a, button, input, textarea, select, [tabindex]';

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
    /** The input or the text area. */
    ref?: Ref<FieldControl> | undefined;
    className?: string | undefined;
    style?: CSSProperties | undefined;
};

type NativeOmit = 'size' | 'className' | 'style' | 'children' | 'ref';

type SingleLineProps = SharedProps &
    Omit<ComponentProps<'input'>, NativeOmit | 'aria-label'> & {
        multiline?: false;
        maxRows?: undefined;
    };

type MultilineProps = SharedProps &
    Omit<ComponentProps<'textarea'>, NativeOmit | 'aria-label'> & {
        /** Shows a text area for more than one line. It grows with its lines. */
        multiline: true;
        /** The most lines that show before the text area scrolls. */
        maxRows?: number | undefined;
    };

/** The props of TextField. The native props, like `name`, `required` and `maxLength`, go to the input or text area. */
export type TextFieldProps = SingleLineProps | MultilineProps;

/**
 * A field for text on one line or many, with a label, slots before and after the value, and the parts
 * TextField.Clear, TextField.Reveal and TextField.Count. In a Field, it shows the description and the errors.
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
    const fallbackId = useId();
    const [element, setElement] = useState<FieldControl | null>(null);
    const [typed, setTyped] = useState(() =>
        String(control.defaultValue ?? '')
    );
    const [revealed, setRevealed] = useState(false);
    const [tipOpen, setTipOpen] = useState(false);
    const registerControl = field?.registerControl;
    // The field keeps the element for its parts and its Field, and the caller's ref still gets it.
    const controlRef = useMemo(
        () => composeRefs<FieldControl>(setElement, registerControl, ref),
        [registerControl, ref]
    );

    const value = control.value === undefined ? typed : String(control.value);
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
        if (!element || !form) return;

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
    }, [element]);

    const recheck = field?.recheck;
    const inputLimits = control.multiline
        ? ''
        : [
              control.type,
              control.pattern,
              control.min,
              control.max,
              control.step,
          ].join(' ');
    // A value or a limit from the app fires no input event, so the Field checks again after the render.
    useEffect(
        () => recheck?.(),
        [
            recheck,
            control.value,
            control.required,
            control.minLength,
            control.maxLength,
            inputLimits,
        ]
    );

    // Without field-sizing, a text area keeps its first height, so the script sets the height of its lines.
    useLayoutEffect(() => {
        if (SIZES_ITSELF || !(element instanceof HTMLTextAreaElement)) return;
        fitHeight(element);
    }, [element, value]);

    // A narrower text area wraps its text onto more lines, so a new width fits the height again.
    useEffect(() => {
        if (SIZES_ITSELF || !(element instanceof HTMLTextAreaElement)) return;
        let width = element.clientWidth;
        const observer = new ResizeObserver(() => {
            if (element.clientWidth === width) return;
            width = element.clientWidth;
            fitHeight(element);
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, [element]);

    const context = useMemo(
        () => ({
            control: element,
            value,
            maxLength: control.maxLength,
            editable: !control.disabled && !control.readOnly,
            revealed,
            setRevealed,
        }),
        [
            element,
            value,
            control.maxLength,
            control.disabled,
            control.readOnly,
            revealed,
        ]
    );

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
    let input: ReactElement;
    if (control.multiline) {
        const { multiline: _multiline, rows = 2, onInput, ...rest } = control;
        input = (
            <textarea
                {...rest}
                {...shared}
                rows={rows}
                onInput={(event) => {
                    track(event);
                    onInput?.(event);
                }}
            />
        );
    } else {
        const {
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

    const focusValue = (event: PointerEvent<HTMLDivElement>) => {
        const target = event.target;
        if (!(target instanceof Element) || target.closest(INTERACTIVE)) return;
        event.preventDefault();
        element?.focus();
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
        <label data-part="label" htmlFor={id}>
            <Text inline>{label}</Text>
            {isDescriptionInline && descriptionNode && <> {descriptionNode}</>}
        </label>
    );
    const box = (
        <div data-part="box" onPointerDown={focusValue}>
            {start !== undefined && <span data-part="start">{start}</span>}
            <span data-part="value">
                {input}
                {isFloating && labelNode}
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

    return (
        <TextFieldContext value={context}>
            <div
                className={clsx('text-field', className)}
                style={{
                    '--text-field-rows': control.multiline
                        ? (control.rows ?? 2)
                        : undefined,
                    '--text-field-max-rows': maxRows,
                    ...style,
                }}
                data-variant={variant}
                data-size={size}
                data-label={labelPlace}
                data-multiline={control.multiline || undefined}
            >
                {!isFloating && labelNode}
                {field ? (
                    <Tooltip
                        label={field.error}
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
}
