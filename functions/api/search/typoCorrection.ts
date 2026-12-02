import * as R from "remeda"

/**
 * The fewest edits that turn `typed` into the start of `word`, so a word still
 * being typed ("popultio") is one edit from "population"
 */
export function prefixEditDistance(typed: string, word: string): number {
    // previous[j]: the edits between the typed letters so far and word's first j
    let previous = Array.from({ length: word.length + 1 }, (_, j) => j)
    for (let i = 1; i <= typed.length; i++) {
        const current = [i]
        for (let j = 1; j <= word.length; j++)
            current[j] = Math.min(
                previous[j] + 1,
                current[j - 1] + 1,
                previous[j - 1] + (typed[i - 1] === word[j - 1] ? 0 : 1)
            )
        previous = current
    }
    return Math.min(...previous)
}

/** Algolia's default typo tolerance: one typo from 4 letters, two from 8 */
const allowedTypos = (word: string): number =>
    word.length >= 8 ? 2 : word.length >= 4 ? 1 : 0

/**
 * The query with each typed word that starts no word of the titles replaced by
 * the title word it's a typo of ("popultion" → "population"), or undefined
 * when no word changes
 */
export function correctTypos(
    query: string,
    titles: string[]
): string | undefined {
    const titleWords = R.unique(
        titles.flatMap((title) =>
            title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
        )
    )
    let changed = false
    const words = query
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .map((typed) => {
            if (titleWords.some((word) => word.startsWith(typed))) return typed
            const closest = R.firstBy(
                titleWords.map((word) => ({
                    word,
                    edits: prefixEditDistance(typed, word),
                })),
                (candidate) => candidate.edits
            )
            if (!closest || closest.edits > allowedTypos(typed)) return typed
            changed = true
            return closest.word
        })
    return changed ? words.join(" ") : undefined
}
