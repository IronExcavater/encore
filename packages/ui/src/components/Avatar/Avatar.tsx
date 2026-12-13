import {
    isValidElement,
    type ComponentProps,
    type ReactElement,
    type ReactNode,
} from 'react';
import { Avatar as BaseAvatar } from '@base-ui/react/avatar';
import clsx from 'clsx';

import { Check } from '@encore/icons';

import { toCssSize, type CssLength } from '../../helpers/css';
import Badge from '../Badge/Badge';
import Text from '../Text/Text';

export type AvatarProps = Omit<ComponentProps<'span'>, 'children'> & {
    /** The picture. While it loads, and when it fails or is missing, the children show in its place. */
    src?: string | undefined;
    /** What shows with no picture, like a `<User />` icon or initials. It grows with the avatar. */
    children?: ReactNode;
    /** A circle for a person or an artist, a square for a cover. */
    shape?: 'circle' | 'square';
    /** The width, and so the height. A percentage of the width of the box around it, like `100%` in a Card, stays square. */
    size?: CssLength;
    /** A mark on the top-right edge, like a Badge. A number shows as a small count Badge. Put a count in the name too. */
    badge?: ReactNode;
    /** Shows a check over the picture, like a track that a person chose. A button with `checked` is a toggle. */
    checked?: boolean | undefined;
    /** Another element to render, like `<button type="button" />` for a profile menu or `<a href="…" />` for an artist. */
    render?: ReactElement | undefined;
};

/**
 * A picture of a person, an artist or a cover, on Base UI's `Avatar`. Its name is `aria-label`, and without one it only
 * decorates. It is a button or a link only when `render` makes it one.
 */
export default function Avatar({
    src,
    shape = 'circle',
    size = 40,
    badge,
    checked,
    render,
    className,
    style,
    children,
    ...props
}: AvatarProps) {
    const isButton = isValidElement(render) && render.type === 'button';
    const badgeNode =
        typeof badge === 'number' ? (
            <Badge count={badge} size="small" />
        ) : (
            badge
        );
    return (
        <BaseAvatar.Root
            // A named picture is one image, so the name stays when the fallback takes its place.
            role={
                render === undefined && props['aria-label'] ? 'img' : undefined
            }
            aria-pressed={isButton ? checked : undefined}
            {...props}
            render={render}
            className={clsx('avatar', className)}
            data-shape={shape}
            data-checked={checked || undefined}
            style={{ '--avatar-size': toCssSize(size), ...style }}
        >
            {children !== undefined && (
                <BaseAvatar.Fallback data-part="fallback" aria-hidden>
                    <Text inline>{children}</Text>
                </BaseAvatar.Fallback>
            )}
            {/* The image stays mounted, so the old picture shows until the next one loads. */}
            {src !== undefined && (
                <BaseAvatar.Image
                    src={src}
                    alt=""
                    // A picture is part of the control, not a file to drag out of the page.
                    draggable={false}
                    keepMounted
                    data-part="image"
                />
            )}
            {checked !== undefined && (
                <span data-part="check" aria-hidden>
                    <Check />
                </span>
            )}
            {badge !== undefined && <span data-part="badge">{badgeNode}</span>}
        </BaseAvatar.Root>
    );
}
