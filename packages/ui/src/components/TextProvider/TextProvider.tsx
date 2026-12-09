import { createContext, useContext, useMemo, type ReactNode } from 'react';

import { createNounMatcher, type NounMatcher } from '../../helpers/nouns';
import type { AvatarProps } from '../Avatar/Avatar';

/** A known name, like an artist or an album, that every Text shows with its picture or icon and links to its page. */
export type Noun = {
    /** The name, like `Daft Punk`. Case and accents don't matter. */
    match: string;
    /** Other spellings that match too. */
    aliases?: readonly string[] | undefined;
    /** A route in the app or a web address. */
    href?: string | undefined;
    /** A picture before the name: a circle for an artist, a square for a cover. */
    image?: { src: string; shape?: AvatarProps['shape'] } | undefined;
    /** An icon before the name when it has no picture, or while the picture loads. */
    icon?: ReactNode;
};

type TextSettings = {
    navigate: (to: string) => void;
    resolveHref: (to: string) => string;
    findNouns: NounMatcher<Noun> | null;
    linkSchemes: readonly string[];
};

const TextContext = createContext<TextSettings | null>(null);

export type TextProviderProps = {
    /** Goes to a route in the app, like React Router's `navigate`. */
    navigate: (to: string) => void;
    /** Turns a route into the `href` that a new tab opens, like `#/album/1` for a hash router. */
    resolveHref?: ((to: string) => string) | undefined;
    /** The names that every Text decorates. A new list builds a new matcher, so keep the same list between renders. */
    nouns?: readonly Noun[] | undefined;
    /**
     * The schemes of app links that formatted text can hold, like `music` for `music:track:1`, which opens a desktop
     * app. Web and mail links always work. A new list makes a new editor, so keep the same list between renders.
     */
    linkSchemes?: readonly string[] | undefined;
    children: ReactNode;
};

const NO_SCHEMES: readonly string[] = [];

function keepHref(to: string) {
    return to;
}

/** Connects every Text and Link to the app, so `packages/ui` doesn't depend on its router. */
export default function TextProvider({
    navigate,
    resolveHref = keepHref,
    nouns,
    linkSchemes = NO_SCHEMES,
    children,
}: TextProviderProps) {
    // Without nouns there is no matcher, so a Text does no work for them.
    const findNouns = useMemo(
        () => (nouns?.length ? createNounMatcher(nouns) : null),
        [nouns]
    );
    const settings = useMemo(
        () => ({ navigate, resolveHref, findNouns, linkSchemes }),
        [navigate, resolveHref, findNouns, linkSchemes]
    );
    return (
        <TextContext.Provider value={settings}>{children}</TextContext.Provider>
    );
}

/** The app's settings for text, or `null` when no TextProvider is above. */
export function useTextSettings(): TextSettings | null {
    return useContext(TextContext);
}
