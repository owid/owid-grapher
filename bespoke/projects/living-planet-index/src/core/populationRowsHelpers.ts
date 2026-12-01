import type { Population } from "./livingPlanetDataHelpers.js"
import { formatPlaceLabel, getShortCountryName } from "./populationHelpers.js"
import { NAME_COLLATOR } from "./speciesTableHelpers.js"

export interface PopulationPaging {
    loadedCount: number
    showMoreClickCount: number
}

export interface YearAxis {
    startYear: number
    endYear: number
}

export interface DecadeSpan {
    decade: number
    startXPx: number
    endXPx: number
}

export interface DecadeLabel {
    text: string
    centerXPx: number
}

const INITIAL_ROW_COUNT = 24
const FIRST_SHOW_MORE_STEP = 48
const MIN_ROWS_LEFT = 20

export const POPULATION_HEADER_HEIGHT_PX = 40
export const POPULATION_ROW_HEIGHT_PX = 40
export const SHOW_MORE_HEIGHT_PX = 55

const CONTENT_INSET_LEFT_PX = 25
const CONTENT_INSET_RIGHT_PX = 17

const AXIS_INSET_PX = 2.5
const MIN_DECADE_LABEL_SPAN_PX = 24
const DECADE_LENGTH = 10

export function groupSortedPopulationIndexesBySpecies(
    populations: readonly Population[],
    speciesCount: number
): number[][] {
    const indexesBySpecies: number[][] = Array.from(
        { length: speciesCount },
        () => []
    )
    populations.forEach((population, index) => {
        indexesBySpecies[population.speciesIndex].push(index)
    })
    const countryNames = populations.map((population) =>
        getShortCountryName(population.country)
    )
    const placeLabels = populations.map(formatPlaceLabel)
    for (const indexes of indexesBySpecies) {
        indexes.sort(
            (a, b) =>
                populations[b].n - populations[a].n ||
                NAME_COLLATOR.compare(countryNames[a], countryNames[b]) ||
                NAME_COLLATOR.compare(placeLabels[a], placeLabels[b]) ||
                populations[a].id - populations[b].id
        )
    }
    return indexesBySpecies
}

export interface PopulationRowSelection {
    rowPopulationIndexes: readonly number[]
    shownCount: number
}

export function selectPopulationRows({
    sortedPopulationIndexes,
    isShownByPopulationIndex,
    paging,
    openPopulationIndex,
}: {
    sortedPopulationIndexes: readonly number[]
    isShownByPopulationIndex: readonly boolean[]
    paging: PopulationPaging | undefined
    openPopulationIndex: number | null
}): PopulationRowSelection {
    const rowPopulationIndexes = sortedPopulationIndexes.filter(
        (index) => isShownByPopulationIndex[index]
    )
    const openRowIndex =
        openPopulationIndex === null
            ? -1
            : rowPopulationIndexes.indexOf(openPopulationIndex)
    return {
        rowPopulationIndexes,
        shownCount: countShownPopulationRows({
            paging,
            rowCount: rowPopulationIndexes.length,
            openRowIndex,
        }),
    }
}

function countShownPopulationRows({
    paging,
    rowCount,
    openRowIndex,
}: {
    paging: PopulationPaging | undefined
    rowCount: number
    openRowIndex: number
}): number {
    const requestedCount = Math.max(
        paging?.loadedCount ?? INITIAL_ROW_COUNT,
        openRowIndex + 1
    )
    if (rowCount - requestedCount < MIN_ROWS_LEFT) return rowCount
    return requestedCount
}

export function showMorePopulationRows({
    paging,
    shownCount,
    rowCount,
}: {
    paging: PopulationPaging | undefined
    shownCount: number
    rowCount: number
}): PopulationPaging {
    const showMoreClickCount = paging?.showMoreClickCount ?? 0
    const nextCount =
        shownCount + FIRST_SHOW_MORE_STEP * 2 ** showMoreClickCount
    return {
        loadedCount:
            rowCount - nextCount < MIN_ROWS_LEFT ? rowCount : nextCount,
        showMoreClickCount: showMoreClickCount + 1,
    }
}

export function getOpenSpeciesPopulationsHeightPx({
    shownRowCount,
    hasMoreRows,
}: {
    shownRowCount: number
    hasMoreRows: boolean
}): number {
    return (
        POPULATION_HEADER_HEIGHT_PX +
        shownRowCount * POPULATION_ROW_HEIGHT_PX +
        (hasMoreRows ? SHOW_MORE_HEIGHT_PX : 0)
    )
}

export function getDetailChartWidthPx(tableWidthPx: number): number {
    return tableWidthPx - CONTENT_INSET_LEFT_PX - CONTENT_INSET_RIGHT_PX
}

export function getSpeciesYearAxis(
    populations: readonly Pick<Population, "firstYear" | "lastYear">[]
): YearAxis {
    return {
        startYear: Math.min(...populations.map((p) => p.firstYear)),
        endYear: Math.max(...populations.map((p) => p.lastYear)),
    }
}

export function getYearXPx(
    axis: YearAxis,
    widthPx: number,
    year: number
): number {
    const { startYear, endYear } = axis
    if (startYear === endYear) return widthPx / 2
    const fraction = (year - startYear) / (endYear - startYear)
    return AXIS_INSET_PX + fraction * (widthPx - 2 * AXIS_INSET_PX)
}

export function getDecadeSpans(axis: YearAxis, widthPx: number): DecadeSpan[] {
    const { startYear, endYear } = axis
    const spans: DecadeSpan[] = []
    for (
        let decade = Math.floor(startYear / DECADE_LENGTH) * DECADE_LENGTH;
        decade <= endYear;
        decade += DECADE_LENGTH
    ) {
        spans.push({
            decade,
            startXPx: getYearXPx(axis, widthPx, Math.max(decade, startYear)),
            endXPx: getYearXPx(
                axis,
                widthPx,
                Math.min(decade + DECADE_LENGTH, endYear)
            ),
        })
    }
    return spans
}

export function getDecadeLabels(spans: readonly DecadeSpan[]): DecadeLabel[] {
    return spans
        .filter(
            (span) => span.endXPx - span.startXPx >= MIN_DECADE_LABEL_SPAN_PX
        )
        .map((span) => ({
            text: `${String(span.decade).slice(2)}s`,
            centerXPx: (span.startXPx + span.endXPx) / 2,
        }))
}

/** The 1970s, 1990s, 2010s and so on */
export function getShadedDecadeSpans(
    spans: readonly DecadeSpan[]
): DecadeSpan[] {
    return spans.filter((span) => (span.decade / DECADE_LENGTH) % 2 === 1)
}
