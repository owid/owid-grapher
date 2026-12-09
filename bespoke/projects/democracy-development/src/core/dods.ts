import { useQuery } from "@tanstack/react-query"
import type { DetailDictionary } from "@ourworldindata/utils"
import { getWindowDetails } from "@ourworldindata/components/src/detailsOnDemand.js"

/** Where the site's details on demand live; it allows cross-origin reads */
const DODS_URL = "https://ourworldindata.org/dods.json"

/** A piece of text: plain, or a term with a detail on demand */
export type TextSegment = string | { term: string; dod: string }

const DOD_LINK = /\[([^\]]+)\]\(#dod:([\w-]+)\)/g

/** Split Grapher-style markdown (`[term](#dod:id)`) into plain text and terms */
export function parseDods(text: string): TextSegment[] {
    const segments: TextSegment[] = []
    let last = 0
    for (const match of text.matchAll(DOD_LINK)) {
        if (match.index > last) segments.push(text.slice(last, match.index))
        segments.push({ term: match[1], dod: match[2] })
        last = match.index + match[0].length
    }
    if (last < text.length) segments.push(text.slice(last))
    return segments
}

/** The same text without the DoD markup, for aria labels and the like */
export function stripDods(text: string): string {
    return text.replace(DOD_LINK, "$1")
}

/**
 * The site's details on demand, so the terms read as on the standalone charts. In an article the
 * site has already loaded them onto `window.details`; elsewhere (the demo, staging) they are fetched.
 */
export function useDods(): DetailDictionary | undefined {
    const fromWindow = getWindowDetails()
    const { data } = useQuery({
        queryKey: ["democracy-development", "dods"],
        queryFn: async (): Promise<DetailDictionary> => {
            const response = await fetch(DODS_URL)
            if (!response.ok)
                throw new Error(
                    `Failed to fetch ${DODS_URL}: ${response.status}`
                )
            return response.json()
        },
        enabled: !fromWindow,
        staleTime: Infinity,
        retry: 1,
    })
    return fromWindow ?? data
}
