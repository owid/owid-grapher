import { QueryClient, skipToken, useQuery } from "@tanstack/react-query"

import { fetchJson } from "@ourworldindata/utils"

import { parseBespokeMetadata } from "../../../../components/MetadataModal/bespokeMetadata.js"
import type { BespokeMetadata } from "@ourworldindata/types"
import { DATA_URL } from "./constants.js"
import {
    decodeCitations,
    decodeDescriptions,
    decodeMetadata,
    decodeValues,
    type DescriptionsByScientificName,
    type LivingPlanetCitationsFile,
    type LivingPlanetDescriptionsFile,
    type LivingPlanetMetadata,
    type LivingPlanetMetadataFile,
    type LivingPlanetValuesFile,
    type ValuesByYearOffset,
} from "./livingPlanetDataHelpers.js"

const METADATA_URL = `${DATA_URL}living-planet-database.metadata.v2.json?v=y1`
const VALUES_URL = `${DATA_URL}living-planet-database.values.json`
const CITATIONS_URL = `${DATA_URL}living-planet-database.citations.json`
const DESCRIPTIONS_URL = `${DATA_URL}living-planet-database.descriptions.json`

export const queryClient = new QueryClient()

const queryKeys = {
    metadata: () => ["living-planet-index", "metadata"] as const,
    values: () => ["living-planet-index", "values"] as const,
    citations: () => ["living-planet-index", "citations"] as const,
    descriptions: () => ["living-planet-index", "descriptions"] as const,
}

export interface LivingPlanetData {
    metadata: LivingPlanetMetadata
    provenance: BespokeMetadata | undefined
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
      }

export function useLivingPlanetData(): LivingPlanetDataState {
    const metadataQuery = useQuery({
        queryKey: queryKeys.metadata(),
        queryFn: fetchMetadata,
        staleTime: Infinity,
    })

    const populationCount = metadataQuery.data?.metadata.populations.length
    const values = useQuery({
        queryKey: queryKeys.values(),
        queryFn:
            populationCount === undefined
                ? skipToken
                : async () =>
                      decodeValues(
                          await fetchJson<LivingPlanetValuesFile>(VALUES_URL),
                          populationCount
                      ),
        staleTime: Infinity,
    })
    const citations = useQuery({
        queryKey: queryKeys.citations(),
        queryFn:
            populationCount === undefined
                ? skipToken
                : async () =>
                      decodeCitations(
                          await fetchJson<LivingPlanetCitationsFile>(
                              CITATIONS_URL
                          ),
                          populationCount
                      ),
        staleTime: Infinity,
    })
    const descriptions = useQuery({
        queryKey: queryKeys.descriptions(),
        queryFn:
            metadataQuery.data === undefined
                ? skipToken
                : async () =>
                      decodeDescriptions(
                          await fetchJson<LivingPlanetDescriptionsFile>(
                              DESCRIPTIONS_URL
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
    }
}

async function fetchMetadata(): Promise<LivingPlanetData> {
    const rawMetadata = await fetchJson<LivingPlanetMetadataFile>(METADATA_URL)
    return {
        metadata: decodeMetadata(rawMetadata),
        provenance: parseBespokeMetadata(rawMetadata),
    }
}
