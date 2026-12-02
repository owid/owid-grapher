import * as R from "remeda"

/**
 * The fewest edits that turn `typed` into the start of `word`, so a word still
 * being typed ("popultio") is one edit from "population". Swapping two
 * adjacent letters is one edit, as for Algolia ("popultoin" is two).
 */
export function prefixEditDistance(typed: string, word: string): number {
    // rows[i][j]: the edits between typed's first i letters and word's first j
    const rows = [Array.from({ length: word.length + 1 }, (_, j) => j)]
    for (let i = 1; i <= typed.length; i++) {
        const row = [i]
        for (let j = 1; j <= word.length; j++) {
            row[j] = Math.min(
                rows[i - 1][j] + 1,
                row[j - 1] + 1,
                rows[i - 1][j - 1] + (typed[i - 1] === word[j - 1] ? 0 : 1)
            )
            if (
                i > 1 &&
                j > 1 &&
                typed[i - 1] === word[j - 2] &&
                typed[i - 2] === word[j - 1]
            )
                row[j] = Math.min(row[j], rows[i - 2][j - 2] + 1)
        }
        rows.push(row)
    }
    return Math.min(...rows[typed.length])
}

/** Algolia's default typo tolerance: one typo from 4 letters, two from 8 */
const allowedTypos = (word: string): number =>
    word.length >= 8 ? 2 : word.length >= 4 ? 1 : 0

/**
 * The query with each typed word the titles wouldn't match (the last word
 * starting none of their words, another word equal to none) replaced by the
 * title word it's a typo of ("popultion" → "population"), or undefined when
 * no word changes
 */
export function correctTypos(
    query: string,
    titles: string[]
): string | undefined {
    const titleWords = R.unique(
        titles.flatMap((title) =>
            title
                .toLowerCase()
                .split(/[^\p{L}\p{N}]+/u)
                .filter(Boolean)
        )
    )
    let changed = false
    const words = query
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .map((typed, i, typedWords) => {
            // Titles match the last word as a prefix and the others whole
            const isLast = i === typedWords.length - 1
            if (
                titleWords.some((word) =>
                    isLast ? word.startsWith(typed) : word === typed
                )
            )
                return typed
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
