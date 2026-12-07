import { useMemo } from "react"
import * as R from "remeda"
import { faXmark } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"

import { Bounds } from "@ourworldindata/utils"
import { GrapherTooltipAnchor } from "@ourworldindata/types"
import { TooltipCard } from "@ourworldindata/grapher/src/tooltip/TooltipCard.js"
import { TooltipValue } from "@ourworldindata/grapher/src/tooltip/TooltipContents.js"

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
    /**
     * Pinned only: closes the tooltip and the hover line with it, from an ×
     * in the card's corner (touch screens have no pointer to move away)
     */
    onDismiss?: () => void
    /** The income under the cursor, which shares are computed against (the tooltip only shows while no poverty line is set) */
    line: number
    /**
     * What the tooltip is about, with the colour of each one's swatch in the
     * chart: one entity, or several when the pointer is over overlapping
     * countries
     */
    entities: { key: string; color?: string }[]
    /**
     * Compare-countries view: the share heads the card and each country gets
     * a row (swatch, name, dotted leader, value), however many there are
     */
    asList?: boolean
    yearData: IncomeDistributionYear
    year: number
    currency: Currency
    timeInterval: TimeInterval
}

export function IncomeDistributionTooltip({
    position,
    containerBounds,
    isPinned,
    onDismiss,
    line,
    entities,
    asList = false,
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
        headerAside:
            isPinned && onDismiss ? (
                <button
                    type="button"
                    className="income-distribution-tooltip__close"
                    aria-label="Close"
                    onClick={onDismiss}
                >
                    <FontAwesomeIcon icon={faXmark} aria-hidden />
                </button>
            ) : undefined,
    }

    if (asList) {
        // Highest share first
        const rows = R.sortBy(
            entities.map(({ key, color }) => ({
                key,
                color,
                share: shares.get(key),
            })),
            [({ share }) => share ?? -1, "desc"]
        )
        return (
            <TooltipCard {...cardProps} title={label} subtitle={year}>
                <ul className="income-distribution-tooltip-list">
                    {rows.map(({ key, color, share }) => (
                        <li
                            key={key}
                            className="income-distribution-tooltip-list__row"
                        >
                            <span
                                className="income-distribution-tooltip-list__swatch"
                                style={{ backgroundColor: color }}
                            />
                            <span className="income-distribution-tooltip-list__name">
                                {displayEntityName(key)}
                            </span>
                            <span
                                className="income-distribution-tooltip-list__leader"
                                aria-hidden
                            />
                            <span className="income-distribution-tooltip-list__value">
                                {share !== undefined ? formatShare(share) : "–"}
                            </span>
                        </li>
                    ))}
                </ul>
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
