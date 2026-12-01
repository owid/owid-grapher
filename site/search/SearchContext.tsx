import { createContext, useContext } from "react"
import {
    SearchState,
    SynonymMap,
    TemplateConfig,
    PublicTagGraphArea,
    SearchActions,
} from "@ourworldindata/types"
import { LiteClient } from "algoliasearch/lite"
import { SiteAnalytics } from "../SiteAnalytics.js"

interface SearchContextType {
    state: SearchState
    actions: SearchActions
    liteSearchClient: LiteClient
    templateConfig: TemplateConfig
    topicTagGraph: PublicTagGraphArea[]
    synonymMap: SynonymMap
    analytics: SiteAnalytics
}

export const SearchContext = createContext<SearchContextType | null>(null)

export const useSearchContext = () => {
    const context = useContext(SearchContext)
    if (!context) {
        throw new Error(
            "useSearchContext must be used within a SearchContext.Provider"
        )
    }
    return context
}
