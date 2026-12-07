import { useCallback, useState } from "react"
import { debounce, parseAsString, useQueryStates } from "nuqs"

import { useEmbedOptions } from "../../../../hooks/useEmbedOptions.js"
import { NO_FILTERS } from "./filterHelpers.js"
import type { LivingPlanetMetadata } from "./livingPlanetDataHelpers.js"
import { DEFAULT_TABLE_SORT } from "./speciesTableHelpers.js"
import {
    parseUrlState,
    serializeUrlState,
    type UrlState,
} from "./urlStateHelpers.js"

const URL_WRITE_DEBOUNCE_MS = 300

export function useLivingPlanetUrlState(metadata: LivingPlanetMetadata): {
    initialUrlState: UrlState
    writeUrlState: (state: UrlState) => void
} {
    const { urlSync } = useEmbedOptions()
    const [query, setQuery] = useQueryStates({
        view: parseAsString,
        q: parseAsString,
        place: parseAsString,
        group: parseAsString,
        status: parseAsString,
        sort: parseAsString,
        order: parseAsString,
        species: parseAsString,
        population: parseAsString,
    })
    const [initialUrlState] = useState<UrlState>(() => {
        if (!urlSync)
            return {
                filters: NO_FILTERS,
                sort: DEFAULT_TABLE_SORT,
                openSpecies: null,
            }
        return parseUrlState(query, metadata)
    })
    const writeUrlState = useCallback(
        (state: UrlState): void => {
            if (!urlSync) return
            void setQuery(serializeUrlState(state, metadata), {
                history: "replace",
                limitUrlUpdates: debounce(URL_WRITE_DEBOUNCE_MS),
            })
        },
        [urlSync, setQuery, metadata]
    )
    return { initialUrlState, writeUrlState }
}
