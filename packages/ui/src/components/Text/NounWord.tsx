import type { ReactNode } from 'react';

import type { NounMatcher } from '../../helpers/nouns';
import Avatar from '../Avatar/Avatar';
import Link from '../Link/Link';
import TextProvider, {
    useTextSettings,
    type Noun,
} from '../TextProvider/TextProvider';

const GRAPHEMES = new Intl.Segmenter();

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
    const settings = useTextSettings();
    // An Avatar's fallback renders through Text, so a noun in the picture would decorate itself without end.
    const plainPicture = settings ? (
        <TextProvider
            navigate={settings.navigate}
            resolveHref={settings.resolveHref}
        >
            {picture}
        </TextProvider>
    ) : (
        picture
    );
    const lead =
        GRAPHEMES.segment(children)[Symbol.iterator]().next().value?.segment ??
        '';
    // The picture and the first character stay on one line, and the rest of a long name can still wrap.
    const words = (
        <>
            <span data-part="lead">
                {picture !== undefined && (
                    <span data-part="icon" aria-hidden>
                        {plainPicture}
                    </span>
                )}
                {lead}
            </span>
            {children.slice(lead.length)}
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
