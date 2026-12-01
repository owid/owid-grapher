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
    getShadedDecadeSpans,
    type DecadeSpan,
    type YearAxis,
} from "../core/populationRowsHelpers.js"
import { SPARKLINE_WIDTH_PX } from "../core/sparklineHelpers.js"
import { Sparkline } from "./Sparkline.js"

export function PopulationRows({
    populations,
    shownPopulationIndexes,
    rowCount,
    axis,
    values,
    onShowMore,
}: {
    populations: readonly Population[]
    shownPopulationIndexes: readonly number[]
    rowCount: number
    axis: YearAxis
    values: ValuesByYearOffset[] | undefined
    onShowMore: () => void
}): React.ReactElement {
    const decadeSpans = getDecadeSpans(axis, SPARKLINE_WIDTH_PX)
    const decadeLabels = getDecadeLabels(decadeSpans)
    const shadedDecadeSpans = getShadedDecadeSpans(decadeSpans)
    const leftCount = rowCount - shownPopulationIndexes.length
    return (
        <table className="population-rows">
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
                        Change/yr
                    </th>
                    <th
                        scope="col"
                        className="population-rows__header-cell population-rows__header-cell--sparkline"
                    >
                        <span className="sr-only">Trend over time</span>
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
                    </th>
                </tr>
            </thead>
            <tbody>
                {shownPopulationIndexes.map((populationIndex) => (
                    <PopulationRow
                        key={populations[populationIndex].id}
                        population={populations[populationIndex]}
                        values={values?.[populationIndex]}
                        axis={axis}
                        shadedDecadeSpans={shadedDecadeSpans}
                    />
                ))}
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
    values,
    axis,
    shadedDecadeSpans,
}: {
    population: Population
    values: ValuesByYearOffset | undefined
    axis: YearAxis
    shadedDecadeSpans: readonly DecadeSpan[]
}): React.ReactElement {
    return (
        <tr className="population-rows__row">
            <th scope="row" className="population-rows__cell">
                <PopulationLocation population={population} />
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
                <Sparkline
                    values={values}
                    firstYear={population.firstYear}
                    axis={axis}
                    shadedDecadeSpans={shadedDecadeSpans}
                    trendClass={getTrendClass(population.annual)}
                />
            </td>
        </tr>
    )
}

function PopulationLocation({
    population,
}: {
    population: Population
}): React.ReactElement {
    const { placeLabel, country } = getLocation(population)
    return (
        <span className="population-rows__location">
            {placeLabel}
            {country && (
                <span className="population-rows__country">, {country}</span>
            )}
        </span>
    )
}
