import { QueryClient, skipToken, useQuery } from "@tanstack/react-query"

import { fetchJson } from "@ourworldindata/utils"

import { parseBespokeMetadata } from "../../../../components/MetadataModal/bespokeMetadata.js"
import type { BespokeMetadata } from "@ourworldindata/types"
import type { BespokeComponentDataUrls } from "owid-bespoke-types"
import {
    decodeCitations,
    decodeDescriptions,
    createUnspreadPositions,
    decodeMetadata,
    decodeStackOffsets,
    decodeValues,
    type DescriptionsByScientificName,
    type LivingPlanetCitationsFile,
    type LivingPlanetDescriptionsFile,
    type LivingPlanetMetadata,
    type LivingPlanetMetadataFile,
    type LivingPlanetValuesFile,
    type SpreadPositions,
    type StackOffsetsFile,
    type ValuesByYearOffset,
} from "./livingPlanetDataHelpers.js"

export const queryClient = new QueryClient()

const queryKeys = {
    metadata: (url: string) =>
        ["living-planet-index", "metadata", url] as const,
    values: (url: string) => ["living-planet-index", "values", url] as const,
    citations: (url: string) =>
        ["living-planet-index", "citations", url] as const,
    descriptions: (url: string) =>
        ["living-planet-index", "descriptions", url] as const,
}

export interface LivingPlanetData {
    metadata: LivingPlanetMetadata
    provenance: BespokeMetadata | undefined
    spreadPositions: SpreadPositions
}

export type LivingPlanetDataState =
    | { status: "pending" }
    | { status: "error" }
    | {
          status: "success"
          data: LivingPlanetData
          values: ValuesByYearOffset[] | undefined
          citations: string[] | undefined
          descriptions: DescriptionsByScientificName | undefined
          hasLoadError: boolean
      }

export function useLivingPlanetData({
    dataUrl,
    metadataUrl,
}: BespokeComponentDataUrls): LivingPlanetDataState {
    const valuesUrl = `${dataUrl}/living-planet-database.values.json`
    const citationsUrl = `${dataUrl}/living-planet-database.citations.json`
    const descriptionsUrl = `${dataUrl}/living-planet-database.descriptions.json`
    const stackOffsetsUrl = `${dataUrl}/living-planet-database.stack-offsets.json`

    const metadataQuery = useQuery({
        queryKey: queryKeys.metadata(metadataUrl),
        queryFn: () => fetchMetadata(metadataUrl, stackOffsetsUrl),
        staleTime: Infinity,
    })

    const populationCount = metadataQuery.data?.metadata.populations.length
    const values = useQuery({
        queryKey: queryKeys.values(valuesUrl),
        queryFn:
            populationCount === undefined
                ? skipToken
                : async () =>
                      decodeValues(
                          await fetchJson<LivingPlanetValuesFile>(valuesUrl),
                          populationCount
                      ),
        staleTime: Infinity,
    })
    const citations = useQuery({
        queryKey: queryKeys.citations(citationsUrl),
        queryFn:
            populationCount === undefined
                ? skipToken
                : async () =>
                      decodeCitations(
                          await fetchJson<LivingPlanetCitationsFile>(
                              citationsUrl
                          ),
                          populationCount
                      ),
        staleTime: Infinity,
    })
    const descriptions = useQuery({
        queryKey: queryKeys.descriptions(descriptionsUrl),
        queryFn:
            metadataQuery.data === undefined
                ? skipToken
                : async () =>
                      decodeDescriptions(
                          await fetchJson<LivingPlanetDescriptionsFile>(
                              descriptionsUrl
                          )
                      ),
        staleTime: Infinity,
    })

    if (metadataQuery.status === "pending") return { status: "pending" }
    if (metadataQuery.status === "error") return { status: "error" }
    return {
        status: "success",
        data: metadataQuery.data,
        values: values.data,
        citations: citations.data,
        descriptions: descriptions.data,
        hasLoadError: [values, citations, descriptions].some(
            (query) => query.status === "error"
        ),
    }
}

async function fetchMetadata(
    metadataUrl: string,
    stackOffsetsUrl: string
): Promise<LivingPlanetData> {
    const [rawMetadata, rawStackOffsets] = await Promise.all([
        fetchJson<LivingPlanetMetadataFile>(metadataUrl),
        fetchJson<StackOffsetsFile>(stackOffsetsUrl).catch(() => undefined),
    ])
    const metadata = decodeMetadata(rawMetadata)
    return {
        metadata,
        provenance: parseBespokeMetadata(rawMetadata),
        spreadPositions: decodeSpreadPositions(rawStackOffsets, metadata),
    }
}

function decodeSpreadPositions(
    rawStackOffsets: StackOffsetsFile | undefined,
    metadata: LivingPlanetMetadata
): SpreadPositions {
    const { populations } = metadata
    if (!rawStackOffsets) return createUnspreadPositions(populations)
    try {
        return decodeStackOffsets(rawStackOffsets, populations)
    } catch {
        return createUnspreadPositions(populations)
    }
}
