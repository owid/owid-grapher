import type { SearchMatchRanges } from "@ourworldindata/types"

/** Text with the search's words in bold, at the ranges /api/search returned */
export function SearchHighlightedText({
    text,
    ranges = [],
}: {
    text: string
    ranges?: SearchMatchRanges
}) {
    const parts: React.ReactNode[] = []
    let cursor = 0
    for (const [start, end] of [...ranges].sort(([a], [b]) => a - b)) {
        if (start < cursor || end <= start || end > text.length) continue
        if (start > cursor) parts.push(text.slice(cursor, start))
        parts.push(<strong key={start}>{text.slice(start, end)}</strong>)
        cursor = end
    }
    parts.push(text.slice(cursor))
    return <>{parts}</>
}
