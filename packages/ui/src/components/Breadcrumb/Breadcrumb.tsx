import {
    Children,
    cloneElement,
    isValidElement,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type ReactElement,
    type ReactNode,
} from 'react';
import clsx from 'clsx';

import { ChevronRight, Ellipsis } from '@encore/icons';

import Button from '../Button/Button';
import type { LinkProps } from '../Link/Link';
import Menu from '../Menu/Menu';
import MenuRow from '../MenuRow/MenuRow';
import { countFolded, type TrailWidths } from './fitTrail';

export type BreadcrumbProps = Omit<ComponentProps<'nav'>, 'children'> & {
    /** The Links of the trail, from the top level to the current page. The last Link is the current page. */
    children?: ReactNode;
    /** The name of the button that shows the pages folded into a menu. */
    moreLabel?: string;
};

/**
 * A trail of Links from the top level to the current page. When the trail is wider than its line, the pages after
 * the first one fold into a menu. The current page always shows, and the first page folds last.
 */
export default function Breadcrumb({
    children,
    moreLabel = 'Show more pages',
    'aria-label': label = 'Breadcrumbs',
    className,
    ...props
}: BreadcrumbProps) {
    const listRef = useRef<HTMLOListElement>(null);
    const [folded, setFolded] = useState(0);
    const [menuOpen, setMenuOpen] = useState(false);
    const refocus = useRef(false);
    const links = Children.toArray(children).filter(isValidElement<LinkProps>);
    const [first, ...rest] = links;
    // The count is one more than the pages between when the first page folds too.
    const between = Math.max(rest.length - 1, 0);
    const isFirstFolded = folded > between;
    const foldedBetween = Math.min(folded, between);
    const foldedLinks = [
        ...(isFirstFolded && first ? [first] : []),
        ...rest.slice(0, foldedBetween),
    ];

    // No dependencies, so a new or changed Link is observed after each render.
    useLayoutEffect(() => {
        const list = listRef.current;
        if (!list) return;

        // A hidden item and a closed menu can't keep focus, so focus goes to the item that now shows its page.
        if (refocus.current || list.querySelector('[data-folded] :focus')) {
            refocus.current = false;
            list.querySelector<HTMLElement>(
                ':scope > li:not([data-folded], :first-child) :is(a, button)'
            )?.focus();
        }

        const fit = () => {
            const next = countFolded(readWidths(list));
            setFolded(next);
            if (next > 0 || !menuOpen) return;
            // A menu with no rows closes, and its trigger is hidden.
            refocus.current = true;
            setMenuOpen(false);
        };
        // The first fit is before the first paint, so a long trail never shows on two lines.
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(list);
        for (const item of list.children) observer.observe(item);
        return () => observer.disconnect();
    });

    return (
        <nav
            {...props}
            aria-label={label}
            className={clsx('breadcrumb', className)}
        >
            <ol ref={listRef} data-part="list">
                {first && (
                    <li
                        data-part="crumb"
                        data-folded={isFirstFolded || undefined}
                    >
                        {markCurrent(first, rest.length === 0)}
                    </li>
                )}
                <li data-part="more" data-folded={folded === 0 || undefined}>
                    <ChevronRight aria-hidden data-part="separator" />
                    <Menu
                        open={menuOpen}
                        onOpenChange={setMenuOpen}
                        trigger={
                            <Button
                                variant="tertiary"
                                size="small"
                                icon={<Ellipsis />}
                                aria-label={moreLabel}
                            />
                        }
                    >
                        {foldedLinks.map(toMenuRow)}
                    </Menu>
                </li>
                {rest.map((link, index) => (
                    <li
                        key={link.key}
                        data-part="crumb"
                        data-folded={index < foldedBetween || undefined}
                    >
                        <ChevronRight aria-hidden data-part="separator" />
                        {markCurrent(link, index === rest.length - 1)}
                    </li>
                ))}
            </ol>
        </nav>
    );
}

// The last Link is the current page, unless the consumer set its aria-current.
// The row keeps the Link's handlers and native props, like target, and drops its inline look.
function toMenuRow({ key, props }: ReactElement<LinkProps>) {
    const {
        underline: _underline,
        className: _className,
        style: _style,
        // MenuRow reads these as a submenu and a checkbox row.
        content: _content,
        defaultChecked: _defaultChecked,
        children,
        ...row
    } = props;
    return (
        <MenuRow key={key} {...row}>
            {children}
        </MenuRow>
    );
}

function markCurrent(link: ReactElement<LinkProps>, isCurrent: boolean) {
    if (!isCurrent) return link;
    return cloneElement(link, {
        'aria-current': link.props['aria-current'] ?? 'page',
    });
}

// Items stop shrinking while the trail measures, so each width is the width the item needs.
function readWidths(list: HTMLOListElement): TrailWidths {
    const widthOf = (element: Element) => element.getBoundingClientRect().width;
    list.toggleAttribute('data-measuring', true);
    const crumbs = list.querySelectorAll(':scope > [data-part="crumb"]');
    const menu = list.querySelector(':scope > [data-part="more"]');
    const widths = {
        items: [...crumbs].map(widthOf),
        menu: menu ? widthOf(menu) : 0,
        gap: Number.parseFloat(getComputedStyle(list).columnGap) || 0,
        available: widthOf(list),
        least: crumbs[0]
            ? Number.parseFloat(getComputedStyle(crumbs[0]).minInlineSize) || 0
            : 0,
    };
    list.removeAttribute('data-measuring');
    return widths;
}
