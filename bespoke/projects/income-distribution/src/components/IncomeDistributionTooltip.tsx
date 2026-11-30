import { useMemo } from "react"

import { Bounds } from "@ourworldindata/utils"
import { GrapherTooltipAnchor } from "@ourworldindata/types"
import { TooltipCard } from "@ourworldindata/grapher/src/tooltip/TooltipCard.js"
import {
    TooltipTable,
    TooltipValue,
} from "@ourworldindata/grapher/src/tooltip/TooltipContents.js"

import { sharesBelowDisplayedLine } from "../core/density.js"
import { formatShare } from "../core/format.js"
import { livingOnLessThanPhrase } from "../core/chartText.js"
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
    /**
     * What the tooltip is about, with the colour of each one's swatch in the
     * chart: one entity, or several when the pointer is over overlapping
     * countries
     */
    entities: { key: string; color?: string }[]
    yearData: IncomeDistributionYear
    year: number
    currency: Currency
    timeInterval: TimeInterval
}

export function IncomeDistributionTooltip({
    position,
    containerBounds,
    isPinned,
    line,
    entities,
    yearData,
    year,
    currency,
    timeInterval,
}: IncomeDistributionTooltipProps): React.ReactElement {
    const keys = entities.map((entity) => entity.key)
    const keysId = keys.join("\n")
    // Against the amount the tooltip shows, not the exact pointer position
    const shares = useMemo(
        () =>
            sharesBelowDisplayedLine(
                yearData,
                line,
                currency,
                timeInterval,
                keysId.split("\n")
            ),
        [yearData, line, currency, timeInterval, keysId]
    )
    const label = `Share of population ${livingOnLessThanPhrase(line, currency, timeInterval)}`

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

    if (entities.length > 1) {
        // Highest share first
        const rows = entities
            .map(({ key, color }) => ({
                name: displayEntityName(key),
                swatch: { color },
                values: [shares.get(key)],
            }))
            .sort((a, b) => (b.values[0] ?? -1) - (a.values[0] ?? -1))
        return (
            <TooltipCard {...cardProps} title={label} subtitle={year}>
                <TooltipTable
                    columns={[
                        {
                            label,
                            formatValue: (value) =>
                                typeof value === "number"
                                    ? formatShare(value)
                                    : "",
                        },
                    ]}
                    rows={rows}
                />
            </TooltipCard>
        )
    }

    const { key, color } = entities[0]
    const share = shares.get(key)
    return (
        <TooltipCard
            {...cardProps}
            title={displayEntityName(key)}
            subtitle={year}
        >
            <TooltipValue
                label={label}
                value={share !== undefined ? formatShare(share) : undefined}
                color={color}
            />
        </TooltipCard>
    )
}
