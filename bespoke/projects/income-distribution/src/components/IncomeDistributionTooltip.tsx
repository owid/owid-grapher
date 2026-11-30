import { useMemo } from "react"

import { Bounds } from "@ourworldindata/utils"
import { GrapherTooltipAnchor } from "@ourworldindata/types"
import { TooltipCard } from "@ourworldindata/grapher/src/tooltip/TooltipCard.js"
import { TooltipValue } from "@ourworldindata/grapher/src/tooltip/TooltipContents.js"

import { sharesBelowDisplayedLine } from "../core/density.js"
import { formatShare } from "../core/format.js"
import { livingOnLessThanPhrase } from "../core/chartText.js"
import { WORLD_ENTITY_NAME } from "../core/constants.js"
import { displayEntityName } from "../core/entityLabels.js"
import type {
    Currency,
    IncomeDistributionYear,
    TimeInterval,
} from "../core/types.js"

export interface IncomeDistributionTooltipProps {
    /** Relative to the chart container */
    position: { x: number; y: number }
    /** The chart container's size */
    containerBounds: Bounds
    /** Pinned to the bottom of the viewport on touch devices */
    isPinned: boolean
    /** The income under the cursor, which shares are computed against (the tooltip only shows while no poverty line is set) */
    line: number
    hoveredEntity: string | null
    yearData: IncomeDistributionYear
    year: number
    currency: Currency
    timeInterval: TimeInterval
    /** Colour of the entity's swatch in the chart, for the value */
    color?: string
}

export function IncomeDistributionTooltip({
    position,
    containerBounds,
    isPinned,
    line,
    hoveredEntity,
    yearData,
    year,
    currency,
    timeInterval,
    color,
}: IncomeDistributionTooltipProps): React.ReactElement {
    const entity = hoveredEntity ?? WORLD_ENTITY_NAME

    // Against the amount the tooltip shows, not the exact pointer position
    const share = useMemo(
        () =>
            sharesBelowDisplayedLine(yearData, line, currency, timeInterval, [
                entity,
            ]).get(entity),
        [yearData, line, currency, timeInterval, entity]
    )

    const cardProps = {
        id: "income-distribution-tooltip",
        x: position.x,
        y: position.y,
        offsetX: 12,
        offsetY: 12,
        style: { maxWidth: 280 },
        containerBounds: isPinned ? undefined : containerBounds,
        anchor: isPinned ? GrapherTooltipAnchor.Bottom : undefined,
    }

    return (
        <TooltipCard
            {...cardProps}
            title={displayEntityName(entity)}
            subtitle={year}
        >
            <TooltipValue
                label={`Share of population ${livingOnLessThanPhrase(line, currency, timeInterval)}`}
                value={share !== undefined ? formatShare(share) : undefined}
                color={color}
            />
        </TooltipCard>
    )
}
