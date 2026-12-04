import {
    useId,
    useState,
    type ComponentProps,
    type CSSProperties,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import clsx from 'clsx';

import { X } from '@encore/icons';

import Text from '../Text/Text';
import TextField from '../TextField/TextField';

type SharedProps = Omit<
    ComponentProps<'div'>,
    'children' | 'defaultValue' | 'style'
> & {
    /** Shows a button that removes the Pill. The parent removes it, then moves focus, like to the next Pill. */
    onRemove?: (() => void) | undefined;
    /** What a screen reader says on the remove button, before the label and the value. */
    removeLabel?: string | undefined;
    /** The size of the control and its text, the same scale as Button and TextField. */
    size?: 'small' | 'medium' | 'large';
    style?: CSSProperties | undefined;
};

type StaticProps = {
    /** What the value is, like `Artist`. */
    label?: ReactNode;
    /** The value, like `Lumen Fields`. */
    children?: ReactNode;
    value?: undefined;
    defaultValue?: undefined;
    onValueChange?: undefined;
    placeholder?: undefined;
};

// An editable value is a text field, so its type requires a label to name the field.
type EditableProps = {
    label: ReactNode;
    children?: undefined;
    /** The value, for a Pill that the parent controls. Any edit prop makes the value a field that a person edits in place. */
    value?: string | undefined;
    /** The value at first, for an editable Pill that keeps its own value. */
    defaultValue?: string | undefined;
    /** Called when an edit ends with Enter or a move away. Escape puts the value back. */
    onValueChange?: ((value: string) => void) | undefined;
    /** What the field shows when the value is empty. */
    placeholder?: string | undefined;
};

export type PillProps = SharedProps & (StaticProps | EditableProps);

/** A label and a value, like a filter. It can have a remove button, and a value that a person edits in place. */
export default function Pill({
    label,
    children,
    value,
    defaultValue,
    onValueChange,
    placeholder,
    onRemove,
    removeLabel = 'Remove',
    size = 'medium',
    className,
    style,
    ...props
}: PillProps) {
    const id = useId();
    const [ownValue, setOwnValue] = useState(defaultValue ?? '');
    const [draft, setDraft] = useState<string | null>(null);
    // Any edit prop makes the value a field, so an empty Pill can take its first value.
    const isEditable = [value, defaultValue, onValueChange, placeholder].some(
        (prop) => prop !== undefined
    );
    const current = value ?? ownValue;
    const shown = draft ?? current;
    const labelId = `${id}-label`;
    const valueId = `${id}-value`;
    const removeId = `${id}-remove`;
    const hasLabel = label !== undefined && label !== null;

    const commit = () => {
        if (draft === null) return;
        setDraft(null);
        if (draft === current) return;
        setOwnValue(draft);
        onValueChange?.(draft);
    };

    const endEdit = (event: KeyboardEvent<HTMLElement>) => {
        if (event.key === 'Escape' && draft !== null) {
            // The edit takes the Escape, so a Dialog around the Pill stays open.
            event.stopPropagation();
            setDraft(null);
            return;
        }
        if (event.key !== 'Enter') return;
        // An Enter that picks an IME candidate is part of the typing, so the IME keeps it. Safari reports only keyCode 229.
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        // An Enter in a form would submit it as well.
        event.preventDefault();
        commit();
    };

    const valueNode = isEditable ? (
        <TextField
            variant="bare"
            label={<span id={labelId}>{label}</span>}
            value={shown}
            placeholder={placeholder}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onKeyDown={endEdit}
            onBlur={commit}
        />
    ) : (
        <>
            {hasLabel && (
                <Text inline id={labelId} data-part="label">
                    {label}
                </Text>
            )}
            <Text inline id={valueId} data-part="value">
                {children}
            </Text>
        </>
    );

    const removeNames = [removeId, hasLabel && labelId, valueId];
    return (
        <div
            {...props}
            className={clsx('pill', className)}
            data-size={size}
            data-editable={isEditable || undefined}
            style={{
                // Browsers without field-sizing give the field a width in characters.
                '--pill-value-chars': Math.max(
                    shown.length,
                    placeholder?.length ?? 0,
                    1
                ),
                ...style,
            }}
        >
            {valueNode}
            {onRemove && (
                <button
                    type="button"
                    data-part="remove"
                    aria-labelledby={removeNames.filter(Boolean).join(' ')}
                    onClick={onRemove}
                >
                    <span id={removeId} hidden>
                        {removeLabel}
                    </span>
                    {/* A field's value isn't text, so the name reads the kept value from here. */}
                    {isEditable && (
                        <span id={valueId} hidden>
                            {current}
                        </span>
                    )}
                    <X aria-hidden />
                </button>
            )}
        </div>
    );
}
