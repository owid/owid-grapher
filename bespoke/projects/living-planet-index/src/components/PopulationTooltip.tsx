import type { Point } from "@ourworldindata/utils"
import { GrapherTooltipAnchor } from "@ourworldindata/utils"
import { TooltipCard } from "@ourworldindata/grapher/src/tooltip/TooltipCard.js"

import { TREND_COLORS } from "../core/constants.js"
import type { Population, Species } from "../core/livingPlanetDataHelpers.js"
import {
    formatRate,
    getLocation,
    getSpeciesName,
    getTrendClass,
} from "../core/populationHelpers.js"
import { getSpeciesPhotoUrl } from "../core/openSpeciesHelpers.js"
import { GroupIcon } from "./GroupIcon.js"
import { RedListBadge } from "./RedListBadge.js"

const POINTER_OFFSET_PX = 14

export type PopulationTooltipPlacement =
    | { kind: "hovering"; position: Point }
    | { kind: "pinned" }

export function PopulationTooltip({
    population,
    species,
    placement,
    containerBounds,
}: {
    population: Population
    species: Species
    placement: PopulationTooltipPlacement
    containerBounds: { width: number; height: number }
}): React.ReactElement {
    const isPinned = placement.kind === "pinned"
    return (
        <TooltipCard
            id="living-planet-index-population-tooltip"
            x={isPinned ? undefined : placement.position.x}
            y={isPinned ? undefined : placement.position.y}
            offsetX={POINTER_OFFSET_PX}
            offsetY={POINTER_OFFSET_PX}
            anchor={isPinned ? GrapherTooltipAnchor.Bottom : undefined}
            containerBounds={isPinned ? undefined : containerBounds}
            style={{ width: 327 }}
        >
            <PopulationTooltipContent
                population={population}
                species={species}
            />
        </TooltipCard>
    )
}

function PopulationTooltipContent({
    population,
    species,
}: {
    population: Population
    species: Species
}): React.ReactElement {
    const { placeLabel, country } = getLocation(population)
    const { annual, firstYear, lastYear, n } = population
    const name = getSpeciesName(species)
    const lastWordStart = name.lastIndexOf(" ") + 1
    const years =
        firstYear === lastYear ? `${firstYear}` : `${firstYear}–${lastYear}`

    return (
        <div className="living-planet-index-population-tooltip">
            <PopulationPhoto population={population} species={species} />
            <div className="living-planet-index-population-tooltip__text">
                <div>
                    <div className="living-planet-index-population-tooltip__name">
                        {name.slice(0, lastWordStart)}
                        <span className="living-planet-index-population-tooltip__name-end">
                            {name.slice(lastWordStart)}
                            <span className="living-planet-index-population-tooltip__group-icon">
                                <GroupIcon group={population.group} />
                            </span>
                        </span>
                    </div>
                    <div className="living-planet-index-population-tooltip__location">
                        {country === null
                            ? placeLabel
                            : `${placeLabel}, ${country}`}
                    </div>
                    {species.redListStatus && (
                        <div className="living-planet-index-population-tooltip__red-list">
                            <RedListBadge
                                category={species.redListStatus.category}
                            />
                        </div>
                    )}
                </div>
                <div className="living-planet-index-population-tooltip__change">
                    <div className="living-planet-index-population-tooltip__label">
                        Change per year
                    </div>
                    <div className="living-planet-index-population-tooltip__rate-row">
                        <span
                            className="living-planet-index-population-tooltip__rate"
                            style={{
                                color: TREND_COLORS[getTrendClass(annual)],
                            }}
                        >
                            {annual === null ? "No trend" : formatRate(annual)}
                        </span>
                        <span className="living-planet-index-population-tooltip__years">
                            ({years})
                        </span>
                    </div>
                    <div className="living-planet-index-population-tooltip__observations">
                        Based on {n.toLocaleString("en-US")}{" "}
                        {n === 1 ? "observation" : "observations"}
                    </div>
                </div>
            </div>
        </div>
    )
}

function PopulationPhoto({
    population,
    species,
}: {
    population: Population
    species: Species
}): React.ReactElement {
    if (!species.photo) {
        return (
            <div className="living-planet-index-population-tooltip__photo-placeholder">
                <GroupIcon group={population.group} />
            </div>
        )
    }
    return (
        <img
            className="living-planet-index-population-tooltip__photo"
            src={getSpeciesPhotoUrl(species.photo)}
            alt=""
        />
    )
}
