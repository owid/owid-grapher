import { useCallback, useState } from "react"
import { debounce, parseAsString, useQueryStates } from "nuqs"

import { useEmbedOptions } from "../../../../hooks/useEmbedOptions.js"
import {
    parseUrlState,
    serializeUrlState,
    type UrlState,
} from "./urlStateHelpers.js"

const URL_WRITE_DEBOUNCE_MS = 300

export function useLivingPlanetUrlState(): {
    initialUrlState: UrlState
    writeUrlState: (state: UrlState) => void
} {
    const { urlSync } = useEmbedOptions()
    const [query, setQuery] = useQueryStates({ view: parseAsString })
    const [initialUrlState] = useState<UrlState>(() =>
        urlSync ? parseUrlState(query) : {}
    )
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
