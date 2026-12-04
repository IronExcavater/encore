/** The names that a noun matches in a text. */
export type NounNames = {
    match: string;
    /** Other spellings that match too. */
    aliases?: readonly string[] | undefined;
};

/** A noun in a text, from `start` up to `end`, as indexes into the text. */
type NounMatch<Noun> = { start: number; end: number; noun: Noun };

/** Finds the nouns in a text, in order and with no overlaps. */
export type NounMatcher<Noun> = (text: string) => NounMatch<Noun>[];

type Pattern<Noun> = { folded: string; noun: Noun };

type FoldedText = {
    text: string;
    /** For each unit of the folded text, where its character starts in the source, and then the source's length. */
    starts: number[];
};

const MARKS = /\p{M}/gu;
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
// These scripts put no spaces between words, so a noun in them needs no word edge.
const NO_SPACES = /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Thai}]/u;
const PLURAL = 's';
// A capital sigma lowercases to σ alone, so the final form ς folds to σ too.
const FINAL_SIGMA = /ς/g;

/**
 * Builds one matcher for a list of nouns. It matches whole words and ignores case and accents, a possessive or a plural
 * still matches, and the longest match wins. It indexes the nouns by their first word, so a long list stays fast.
 */
export function createNounMatcher<Noun extends NounNames>(
    nouns: readonly Noun[]
): NounMatcher<Noun> {
    const index = new Map<string, Pattern<Noun>[]>();
    for (const noun of nouns) {
        for (const name of [noun.match, ...(noun.aliases ?? [])]) {
            const folded = fold(name).text.trim();
            if (folded === '') continue;
            const key = readKey(folded, 0);
            index.set(key, [...(index.get(key) ?? []), { folded, noun }]);
        }
    }
    for (const patterns of index.values()) {
        patterns.sort((a, b) => b.folded.length - a.folded.length);
    }
    return (source) => findMatches(fold(source), index);
}

function findMatches<Noun>(
    { text, starts }: FoldedText,
    index: Map<string, Pattern<Noun>[]>
): NounMatch<Noun>[] {
    const matches: NounMatch<Noun>[] = [];
    let position = 0;
    while (position < text.length) {
        const end = matchAt(text, position, index);
        if (end === null) {
            position++;
            continue;
        }
        const start = starts[position] ?? 0;
        matches.push({
            start,
            end: starts[end.position] ?? start,
            noun: end.noun,
        });
        position = end.position;
    }
    return matches;
}

// The longest pattern that starts at the position and ends at a word edge, or null.
function matchAt<Noun>(
    text: string,
    position: number,
    index: Map<string, Pattern<Noun>[]>
): { position: number; noun: Noun } | null {
    for (const pattern of findCandidates(text, position, index)) {
        if (!text.startsWith(pattern.folded, position)) continue;
        const end = findWordEnd(text, position + pattern.folded.length);
        if (end !== null) return { position: end, noun: pattern.noun };
    }
    return null;
}

function findCandidates<Noun>(
    text: string,
    position: number,
    index: Map<string, Pattern<Noun>[]>
): Pattern<Noun>[] {
    const char = text.charAt(position);
    if (!isWordUnit(char))
        return /\s/.test(char) ? [] : (index.get(char) ?? []);
    if (isWordUnit(text.charAt(position - 1))) return [];
    const word = readKey(text, position);
    // A plural adds an s to the first word of a one-word noun, like Beatle and Beatles.
    const exact = index.get(word) ?? [];
    const plural = word.endsWith(PLURAL)
        ? index.get(word.slice(0, -1))
        : undefined;
    if (!plural) return exact;
    return [...exact, ...plural].sort(
        (a, b) => b.folded.length - a.folded.length
    );
}

// A noun ends at a word edge, or at a plural s before one. A possessive needs nothing, because the apostrophe is an edge.
function findWordEnd(text: string, end: number): number | null {
    const last = text.charAt(end - 1);
    if (!isWordUnit(last) || !isWordUnit(text.charAt(end))) return end;
    if (text.charAt(end) === PLURAL && !isWordUnit(text.charAt(end + 1))) {
        return end + 1;
    }
    return null;
}

// The first word from the position, or the one unit there when it isn't part of a word.
function readKey(text: string, position: number): string {
    let end = position;
    while (isWordUnit(text.charAt(end))) end++;
    return end === position ? text.charAt(position) : text.slice(position, end);
}

function isWordUnit(unit: string): boolean {
    return LETTER_OR_DIGIT.test(unit) && !NO_SPACES.test(unit);
}

// Folds case and accents one character at a time, and keeps where each folded unit came from in the source.
function fold(source: string): FoldedText {
    let text = '';
    const starts: number[] = [];
    let position = 0;
    for (const char of source) {
        const folded = char
            .normalize('NFD')
            .replace(MARKS, '')
            .toLowerCase()
            .replace(FINAL_SIGMA, 'σ');
        text += folded;
        for (let unit = 0; unit < folded.length; unit++) starts.push(position);
        position += char.length;
    }
    starts.push(source.length);
    return { text, starts };
}
