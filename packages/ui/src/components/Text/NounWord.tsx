import type { ReactNode } from 'react';

import type { NounMatcher } from '../../helpers/nouns';
import Avatar from '../Avatar/Avatar';
import Link from '../Link/Link';
import type { Noun } from '../TextProvider/TextProvider';

type NounWordProps = {
    noun: Noun;
    /** Whether a noun with an `href` is a link. The name of a control holds no links. */
    linked: boolean;
    /** The words as the text spells them. */
    children: string;
};

/** A noun in a text: its picture or icon and its words, as a link to its page when it has one. */
export default function NounWord({ noun, linked, children }: NounWordProps) {
    const { image, icon, href } = noun;
    const picture = image ? (
        <Avatar src={image.src} shape={image.shape ?? 'circle'} size="1.25em">
            {icon}
        </Avatar>
    ) : (
        icon
    );
    const [first = '', ...rest] = children.split(' ');
    // The picture and the first word stay on one line, so a picture never ends a line alone.
    const words = (
        <>
            <span data-part="lead">
                {picture !== undefined && (
                    <span data-part="icon" aria-hidden>
                        {picture}
                    </span>
                )}
                {first}
            </span>
            {rest.length > 0 && ` ${rest.join(' ')}`}
        </>
    );
    const shared = { className: 'noun', 'data-image': image ? '' : undefined };
    if (linked && href !== undefined) {
        return (
            <Link {...shared} href={href} underline="always">
                {words}
            </Link>
        );
    }
    return <span {...shared}>{words}</span>;
}

/** Splits a text at its nouns. Plain and formatted Text both decorate their words with it. */
export function decorateNouns(
    text: string,
    findNouns: NounMatcher<Noun>,
    linked: boolean
): ReactNode {
    const matches = findNouns(text);
    if (matches.length === 0) return text;
    const parts: ReactNode[] = [];
    let position = 0;
    for (const { start, end, noun } of matches) {
        parts.push(
            text.slice(position, start),
            <NounWord key={start} noun={noun} linked={linked}>
                {text.slice(start, end)}
            </NounWord>
        );
        position = end;
    }
    parts.push(text.slice(position));
    return parts;
}
