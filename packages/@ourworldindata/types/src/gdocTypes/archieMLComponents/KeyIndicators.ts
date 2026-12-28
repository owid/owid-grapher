import {
    ArchieMLUnexpectedNonObjectValue,
    EnrichedBlockWithParseErrors,
} from "./generic.js"
import { EnrichedBlockText, RawBlockText } from "./Text.js"

type RawKeyIndicatorValue = {
    datapageUrl?: string
    title?: string
    text?: RawBlockText[]
    source?: string
}

export type RawKeyIndicator = {
    type: "key-indicator"
    value: RawKeyIndicatorValue | ArchieMLUnexpectedNonObjectValue
}

export type EnrichedKeyIndicator = {
    type: "key-indicator"
    datapageUrl: string
    title: string
    text: EnrichedBlockText[]
    source?: string
} & EnrichedBlockWithParseErrors

export type RawBlockKeyIndicatorCollection = {
    type: "key-indicator-collection"
    value: {
        heading?: string
        subtitle?: string
        button?: {
            text?: string
            url?: string
        }
        indicators: RawKeyIndicator[]
    }
}

/** @see [KeyIndicatorCollection.md](./KeyIndicatorCollection.md) */
export type EnrichedBlockKeyIndicatorCollection = {
    type: "key-indicator-collection"
    heading?: string
    subtitle?: string
    button?: {
        text: string
        url: string
    }
    blocks: EnrichedKeyIndicator[]
} & EnrichedBlockWithParseErrors
