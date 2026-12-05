import cx from "clsx"
import { Fragment } from "react"
import { Tippy } from "@ourworldindata/utils"

import { useTippyContainer } from "../../../../hooks/useTippyContainer.js"

import { TREND_COLORS } from "../core/constants.js"
import type {
    Population,
    ValuesByYearOffset,
} from "../core/livingPlanetDataHelpers.js"
import {
    formatRate,
    getLocation,
    getTrendClass,
} from "../core/populationHelpers.js"
import {
    getDecadeLabels,
    getDecadeSpans,
    getDetailChartWidthPx,
    getShadedDecadeSpans,
    type DecadeSpan,
    type YearAxis,
} from "../core/populationRowsHelpers.js"
import { SPARKLINE_WIDTH_PX } from "../core/sparklineHelpers.js"
import { layOutDetailText } from "../core/populationDetailHelpers.js"
import { PopulationDetail } from "./PopulationDetail.js"
import { Sparkline } from "./Sparkline.js"

const CHANGE_PER_YEAR_DESCRIPTION =
    "Average change per year, calculated the same way as in the Living Planet Report: from the first to the last count for short series, and along a smoothed trend for longer ones."

export function PopulationRows({
    populations,
    shownPopulationIndexes,
    rowCount,
    axis,
    values,
    citations,
    tableWidthPx,
    openPopulationIndex,
    mapHoveredPopulationIndex,
    onShowMore,
    onPopulationClick,
}: {
    populations: readonly Population[]
    shownPopulationIndexes: readonly number[]
    rowCount: number
    axis: YearAxis
    values: ValuesByYearOffset[] | undefined
    citations: string[] | undefined
    tableWidthPx: number
    openPopulationIndex: number | null
    mapHoveredPopulationIndex: number | null
    onShowMore: () => void
    onPopulationClick: (populationIndex: number) => void
}): React.ReactElement {
    const { ref: tableRef, getTippyContainer } =
        useTippyContainer<HTMLTableElement>()
    const decadeSpans = getDecadeSpans(axis, SPARKLINE_WIDTH_PX)
    const decadeLabels = getDecadeLabels(decadeSpans)
    const shadedDecadeSpans = getShadedDecadeSpans(decadeSpans)
    const leftCount = rowCount - shownPopulationIndexes.length
    const isOnlyShownRowOpen =
        shownPopulationIndexes.length === 1 &&
        shownPopulationIndexes[0] === openPopulationIndex
    return (
        <table className="population-rows" ref={tableRef}>
            <colgroup>
                <col />
                <col className="population-rows__col-rate" />
                <col className="population-rows__col-sparkline" />
            </colgroup>
            <thead>
                <tr>
                    <th
                        scope="col"
                        className="population-rows__header-cell population-rows__header-cell--location"
                    >
                        Location
                    </th>
                    <th
                        scope="col"
                        className="population-rows__header-cell population-rows__header-cell--rate"
                    >
                        <Tippy
                            content={CHANGE_PER_YEAR_DESCRIPTION}
                            placement="top"
                            appendTo={getTippyContainer}
                        >
                            <span
                                className="population-rows__rate-label"
                                tabIndex={0}
                            >
                                Change/yr
                            </span>
                        </Tippy>
                    </th>
                    <th
                        scope="col"
                        className="population-rows__header-cell population-rows__header-cell--sparkline"
                    >
                        <span className="sr-only">Trend over time</span>
                        {!isOnlyShownRowOpen && (
                            <span
                                className="population-rows__decades"
                                aria-hidden="true"
                            >
                                {decadeLabels.map((label) => (
                                    <span
                                        key={label.text}
                                        className="population-rows__decade"
                                        style={{ left: label.centerXPx }}
                                    >
                                        {label.text}
                                    </span>
                                ))}
                            </span>
                        )}
                    </th>
                </tr>
            </thead>
            <tbody>
                {shownPopulationIndexes.map((populationIndex) => {
                    const population = populations[populationIndex]
                    const isOpen = populationIndex === openPopulationIndex
                    return (
                        <Fragment key={population.id}>
                            <PopulationRow
                                population={population}
                                populationIndex={populationIndex}
                                values={values?.[populationIndex]}
                                axis={axis}
                                shadedDecadeSpans={shadedDecadeSpans}
                                isOpen={isOpen}
                                isMapHovered={
                                    populationIndex ===
                                    mapHoveredPopulationIndex
                                }
                                onClick={() =>
                                    onPopulationClick(populationIndex)
                                }
                            />
                            {isOpen && (
                                <PopulationDetailRow
                                    population={population}
                                    values={values?.[populationIndex]}
                                    citation={citations?.[populationIndex]}
                                    chartWidthPx={getDetailChartWidthPx(
                                        tableWidthPx
                                    )}
                                />
                            )}
                        </Fragment>
                    )
                })}
                {leftCount > 0 && (
                    <tr>
                        <td
                            colSpan={3}
                            className="population-rows__show-more-cell"
                        >
                            <button
                                type="button"
                                className="population-rows__show-more"
                                onClick={(event) => {
                                    event.stopPropagation()
                                    onShowMore()
                                }}
                            >
                                Show more
                                <span className="population-rows__show-more-count">
                                    {" "}
                                    ({leftCount.toLocaleString("en-US")} left)
                                </span>
                            </button>
                        </td>
                    </tr>
                )}
            </tbody>
        </table>
    )
}

function PopulationRow({
    population,
    populationIndex,
    values,
    axis,
    shadedDecadeSpans,
    isOpen,
    isMapHovered,
    onClick,
}: {
    population: Population
    populationIndex: number
    values: ValuesByYearOffset | undefined
    axis: YearAxis
    shadedDecadeSpans: readonly DecadeSpan[]
    isOpen: boolean
    isMapHovered: boolean
    onClick: () => void
}): React.ReactElement {
    return (
        <tr
            className={cx("population-rows__row", {
                "population-rows__row--open": isOpen,
                "population-rows__row--map-hovered": isMapHovered,
            })}
            data-population-index={populationIndex}
            onClick={onClick}
        >
            <th scope="row" className="population-rows__cell">
                <PopulationLocation population={population} isOpen={isOpen} />
            </th>
            <td
                className="population-rows__cell population-rows__cell--rate"
                style={{
                    color: TREND_COLORS[getTrendClass(population.annual)],
                }}
            >
                {formatRate(population.annual)}
            </td>
            <td className="population-rows__cell population-rows__cell--sparkline">
                {!isOpen && (
                    <Sparkline
                        values={values}
                        firstYear={population.firstYear}
                        axis={axis}
                        shadedDecadeSpans={shadedDecadeSpans}
                        trendClass={getTrendClass(population.annual)}
                    />
                )}
            </td>
        </tr>
    )
}

function PopulationDetailRow({
    population,
    values,
    citation,
    chartWidthPx,
}: {
    population: Population
    values: ValuesByYearOffset | undefined
    citation: string | undefined
    chartWidthPx: number
}): React.ReactElement {
    return (
        <tr className="population-rows__detail-row">
            <td colSpan={3} className="population-rows__detail-cell">
                <PopulationDetail
                    population={population}
                    values={values}
                    text={layOutDetailText({
                        population,
                        values,
                        citation,
                        widthPx: chartWidthPx,
                    })}
                    chartWidthPx={chartWidthPx}
                    color={TREND_COLORS[getTrendClass(population.annual)]}
                />
            </td>
        </tr>
    )
}

function PopulationLocation({
    population,
    isOpen,
}: {
    population: Population
    isOpen: boolean
}): React.ReactElement {
    const { placeLabel, country } = getLocation(population)
    return (
        <button
            type="button"
            className="population-rows__location"
            aria-expanded={isOpen}
        >
            {placeLabel}
            {country && (
                <span className="population-rows__country">, {country}</span>
            )}
        </button>
    )
}
