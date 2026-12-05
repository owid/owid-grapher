import { useCallback, useState } from "react"
import { debounce, parseAsString, useQueryStates } from "nuqs"

import { useEmbedOptions } from "../../../../hooks/useEmbedOptions.js"
import { NO_FILTERS } from "./filterHelpers.js"
import type { Population } from "./livingPlanetDataHelpers.js"
import { DEFAULT_TABLE_SORT } from "./speciesTableHelpers.js"
import {
    parseUrlState,
    serializeUrlState,
    type UrlState,
} from "./urlStateHelpers.js"

const URL_WRITE_DEBOUNCE_MS = 300

export function useLivingPlanetUrlState(
    populations: readonly Pick<Population, "country" | "region">[]
): {
    initialUrlState: UrlState
    writeUrlState: (state: UrlState) => void
} {
    const { urlSync } = useEmbedOptions()
    const [query, setQuery] = useQueryStates({
        view: parseAsString,
        q: parseAsString,
        place: parseAsString,
        group: parseAsString,
        sort: parseAsString,
        order: parseAsString,
    })
    const [initialUrlState] = useState<UrlState>(() => {
        if (!urlSync) return { filters: NO_FILTERS, sort: DEFAULT_TABLE_SORT }
        return parseUrlState(query, populations)
    })
    const writeUrlState = useCallback(
        (state: UrlState): void => {
            if (!urlSync) return
            void setQuery(serializeUrlState(state), {
                history: "replace",
                limitUrlUpdates: debounce(URL_WRITE_DEBOUNCE_MS),
            })
        },
        [urlSync, setQuery]
    )
    return { initialUrlState, writeUrlState }
}
