import type { SearchMatchRanges } from "@ourworldindata/types"

/** Text with the search's words in bold, at the ranges /api/search returned */
export function SearchHighlightedText({
    text,
    ranges = [],
}: {
    text: string
    ranges?: SearchMatchRanges
}): React.ReactElement {
    const parts: React.ReactNode[] = []
    let cursor = 0
    // By start, the longer of two ranges at one start first
    for (const [start, end] of [...ranges].sort(
        ([a, aEnd], [b, bEnd]) => a - b || bEnd - aEnd
    )) {
        if (start < cursor || end <= start || end > text.length) continue
        if (start > cursor) parts.push(text.slice(cursor, start))
        parts.push(<strong key={start}>{text.slice(start, end)}</strong>)
        cursor = end
    }
    parts.push(text.slice(cursor))
    return <>{parts}</>
}
