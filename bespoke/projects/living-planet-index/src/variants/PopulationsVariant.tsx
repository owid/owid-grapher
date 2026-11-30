import { QueryClientProvider } from "@tanstack/react-query"

import { ChartSkeleton } from "../../../../components/ChartSkeleton/ChartSkeleton.js"
import { ChartError } from "../../../../components/ChartError/ChartError.js"

import type { LivingPlanetIndexConfig } from "../index.js"
import {
    queryClient,
    useLivingPlanetData,
    type LivingPlanetData,
} from "../core/data.js"

export function PopulationsVariant(_props: {
    config: LivingPlanetIndexConfig
}): React.ReactElement {
    return (
        <QueryClientProvider client={queryClient}>
            <FetchingPopulationsVariant />
        </QueryClientProvider>
    )
}

function FetchingPopulationsVariant(): React.ReactElement {
    const state = useLivingPlanetData()

    if (state.status === "pending") {
        return <ChartSkeleton className="living-planet-index__chart-box" />
    }
    if (state.status === "error") {
        return <ChartError className="living-planet-index__chart-box" />
    }
    return <CaptionedPopulationsVariant data={state.data} />
}

function CaptionedPopulationsVariant({
    data,
}: {
    data: LivingPlanetData
}): React.ReactElement {
    const populationCount = data.metadata.populations.length
    const speciesCount = data.metadata.species.length
    return (
        <div className="living-planet-index">
            <p className="living-planet-index__placeholder">
                {populationCount.toLocaleString("en-US")} populations of{" "}
                {speciesCount.toLocaleString("en-US")} species
            </p>
        </div>
    )
}
