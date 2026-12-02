import {
    memo,
    useCallback,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
} from "react"
import { flushSync } from "react-dom"
import { useParentSize } from "@visx/responsive"
import {
    type IconDefinition,
    faArrowDownLong,
    faArrowRightArrowLeft,
    faArrowUpLong,
    faCaretRight,
} from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"

import { TREND_COLORS } from "../core/constants.js"
import {
    describeEmptyResult,
    formatHeaderLabel,
    type Filters,
} from "../core/filterHelpers.js"
import { getSpeciesName } from "../core/populationHelpers.js"
import type {
    DescriptionsByScientificName,
    Group,
    Population,
    Species,
    ValuesByYearOffset,
} from "../core/livingPlanetDataHelpers.js"
import type { OpenSpecies as OpenSpeciesState } from "../core/livingPlanetReducer.js"
import {
    type SortColumn,
    type SortOrder,
    type SpeciesRow,
    type TableSort,
} from "../core/speciesTableHelpers.js"
import type { HoveredRow } from "../core/hoveredRowHelpers.js"
import {
    getOpenSpeciesScrollTopPx,
    getRowOffsetPx,
    getRowWindow,
    getTableHeightPx,
    isOpenBlockScrolledUnderPinnedRow,
    type RowHeightModel,
} from "../core/tableWindowHelpers.js"
import {
    getDetailHeightPx,
    layOutDetailText,
} from "../core/populationDetailHelpers.js"
import {
    getDetailChartWidthPx,
    getOpenSpeciesPopulationsHeightPx,
    getSpeciesYearAxis,
    POPULATION_HEADER_HEIGHT_PX,
    POPULATION_ROW_HEIGHT_PX,
    selectPopulationRows,
    type PopulationPaging,
    type PopulationRowSelection,
} from "../core/populationRowsHelpers.js"
import { GroupIcon } from "./GroupIcon.js"
import { OPEN_SPECIES_BLOCK_HEIGHT_PX } from "../core/openSpeciesHelpers.js"
import { OpenSpecies } from "./OpenSpecies.js"
import { TrendShareBar } from "./TrendShareBar.js"

const ROW_HEIGHT_PX = 40
const HEADER_HEIGHT_PX = 40
const OVERSCAN_ROW_COUNT = 10

const ARIA_SORT_BY_ORDER: Record<SortOrder, "ascending" | "descending"> = {
    asc: "ascending",
    desc: "descending",
}

/** Up when sorted most first */
const SORT_ICON_BY_ORDER: Record<SortOrder, IconDefinition> = {
    asc: faArrowDownLong,
    desc: faArrowUpLong,
}

export const SpeciesTable = memo(function SpeciesTable({
    rows,
    species,
    sort,
    filters,
    openSpecies,
    descriptions,
    values,
    citations,
    hasLoadError,
    populations,
    isShownByPopulationIndex,
    sortedPopulationIndexesBySpecies,
    populationPaging,
    openSpeciesScrollRequestCount,
    mapHoveredPopulationIndex,
    onRowHover,
    onSortColumnSelect,
    onSpeciesOpen,
    onSpeciesClose,
    onShowMorePopulations,
    onPopulationOpen,
    onPopulationClose,
    scrollBoxRef,
    onReset,
}: {
    rows: readonly SpeciesRow[]
    species: readonly Species[]
    sort: TableSort
    filters: Filters
    openSpecies: OpenSpeciesState | null
    descriptions: DescriptionsByScientificName | undefined
    values: ValuesByYearOffset[] | undefined
    citations: string[] | undefined
    hasLoadError: boolean
    populations: readonly Population[]
    isShownByPopulationIndex: readonly boolean[]
    sortedPopulationIndexesBySpecies: readonly (readonly number[])[]
    populationPaging: ReadonlyMap<number, PopulationPaging>
    openSpeciesScrollRequestCount: number
    mapHoveredPopulationIndex: number | null
    onRowHover: (hoveredRow: HoveredRow | null) => void
    onSortColumnSelect: (column: SortColumn) => void
    onSpeciesOpen: (speciesIndex: number) => void
    onSpeciesClose: () => void
    onShowMorePopulations: (
        speciesIndex: number,
        shownCount: number,
        rowCount: number
    ) => void
    onPopulationOpen: (populationIndex: number) => void
    onPopulationClose: () => void
    scrollBoxRef: React.RefObject<HTMLDivElement | null>
    onReset: () => void
}): React.ReactElement {
    const {
        parentRef: measureRef,
        width: viewportWidthPx,
        height: viewportHeightPx,
    } = useParentSize()
    const setScrollBoxRef = useCallback(
        (element: HTMLDivElement | null) => {
            scrollBoxRef.current = element
            measureRef(element)
        },
        [scrollBoxRef, measureRef]
    )
    const [scrollTopPx, setScrollTopPx] = useState(0)

    const openRowIndex = rows.findIndex(
        (row) => row.speciesIndex === openSpecies?.speciesIndex
    )
    const selectRowsOfSpecies = (
        speciesIndex: number,
        openPopulationIndex: number | null
    ): PopulationRowSelection =>
        selectPopulationRows({
            sortedPopulationIndexes:
                sortedPopulationIndexesBySpecies[speciesIndex],
            isShownByPopulationIndex,
            paging: populationPaging.get(speciesIndex),
            openPopulationIndex,
        })
    const openPopulationRows = openSpecies
        ? selectRowsOfSpecies(
              openSpecies.speciesIndex,
              openSpecies.populationIndex
          )
        : null
    const openDetailHeightPx = getOpenDetailHeightPx({
        populationIndex: openSpecies?.populationIndex ?? null,
        populationRows: openPopulationRows,
        populations,
        values,
        citations,
        tableWidthPx: viewportWidthPx,
    })
    const model: RowHeightModel = {
        rowCount: rows.length,
        rowHeightPx: ROW_HEIGHT_PX,
        openItem:
            openRowIndex === -1 || !openPopulationRows
                ? null
                : {
                      index: openRowIndex,
                      heightPx: getOpenItemHeightPx(
                          openPopulationRows,
                          openDetailHeightPx
                      ),
                  },
    }
    const { startIndex, endIndex } = getRowWindow({
        scrollTopPx,
        viewportHeightPx: Math.max(0, viewportHeightPx - HEADER_HEIGHT_PX),
        model,
        overscanRowCount: OVERSCAN_ROW_COUNT,
    })
    const handledScrollRequestRef = useRef(0)
    const scrollToOpenSpecies = useEffectEvent((request: number): void => {
        const scrollBox = scrollBoxRef.current
        if (request === handledScrollRequestRef.current) return
        if (!scrollBox) return
        handledScrollRequestRef.current = request
        const { openItem } = model
        if (!openItem || !openPopulationRows) return
        const openPopulationPosition = openPopulationRows.rowPopulationIndexes
            .slice(0, openPopulationRows.shownCount)
            .indexOf(openSpecies?.populationIndex ?? -1)
        const nextScrollTopPx = getOpenSpeciesScrollTopPx({
            openItemTopPx: getRowOffsetPx(model, openItem.index),
            openPopulationSpanPx: getOpenPopulationSpanPx(
                openPopulationPosition,
                openDetailHeightPx
            ),
            viewportHeightPx: viewportHeightPx - HEADER_HEIGHT_PX,
            pinnedHeightPx: ROW_HEIGHT_PX + POPULATION_HEADER_HEIGHT_PX,
        })
        scrollBox.scrollTop = nextScrollTopPx
    })
    useLayoutEffect(() => {
        if (viewportHeightPx <= 0) return
        scrollToOpenSpecies(openSpeciesScrollRequestCount)
    }, [openSpeciesScrollRequestCount, viewportHeightPx])
    const isOpenItemStuck = isOpenBlockScrolledUnderPinnedRow({
        scrollTopPx,
        model,
        blockHeightPx: OPEN_SPECIES_BLOCK_HEIGHT_PX,
    })

    const onRowOpen = (rowIndex: number, speciesIndex: number): void => {
        const nextModel: RowHeightModel = {
            ...model,
            openItem: {
                index: rowIndex,
                heightPx: getOpenItemHeightPx(
                    selectRowsOfSpecies(speciesIndex, null),
                    0
                ),
            },
        }
        const shiftPx =
            getRowOffsetPx(nextModel, rowIndex) -
            getRowOffsetPx(model, rowIndex)
        flushSync(() => onSpeciesOpen(speciesIndex))
        if (scrollBoxRef.current) scrollBoxRef.current.scrollTop += shiftPx
    }
    const isSortable = rows.length >= 2
    const headerLabel = formatHeaderLabel(filters)
    const formattedRowCount = rows.length.toLocaleString("en-US")

    const onSortLabelClick = (column: SortColumn): void => {
        if (scrollBoxRef.current) scrollBoxRef.current.scrollTop = 0
        onSortColumnSelect(column)
    }

    return (
        <div
            ref={setScrollBoxRef}
            className="species-table"
            tabIndex={-1}
            onScroll={(event) => {
                const { scrollTop } = event.currentTarget
                // Renders the new row window before the browser paints the scroll
                flushSync(() => setScrollTopPx(scrollTop))
            }}
            onPointerOver={(event) => onRowHover(findHoveredRow(event.target))}
            onPointerLeave={() => onRowHover(null)}
        >
            <table
                className="species-table__table"
                aria-rowcount={rows.length + 1}
            >
                <colgroup>
                    <col className="species-table__col-name" />
                    <col className="species-table__col-studies" />
                    <col className="species-table__col-declining" />
                    <col className="species-table__col-increasing" />
                </colgroup>
                <thead>
                    <tr aria-rowindex={1}>
                        <SortHeader
                            column="name"
                            sort={sort}
                            isSortable={isSortable}
                            onSortLabelClick={onSortLabelClick}
                            className="species-table__header-cell species-table__header-cell--name"
                            title={`${headerLabel} (${formattedRowCount})`}
                        >
                            <strong>{headerLabel}</strong>
                            &nbsp;
                            <span className="species-table__header-count">
                                ({formattedRowCount})
                            </span>
                        </SortHeader>
                        <SortHeader
                            column="studies"
                            sort={sort}
                            isSortable={isSortable}
                            onSortLabelClick={onSortLabelClick}
                            className="species-table__header-cell species-table__header-cell--number"
                        >
                            <strong>Studies</strong>
                        </SortHeader>
                        <SortHeader
                            column="declining"
                            sort={sort}
                            isSortable={isSortable}
                            onSortLabelClick={onSortLabelClick}
                            className="species-table__header-cell species-table__header-cell--number"
                        >
                            <strong style={{ color: TREND_COLORS.declining }}>
                                Declining
                            </strong>
                        </SortHeader>
                        <SortHeader
                            column="increasing"
                            sort={sort}
                            isSortable={isSortable}
                            onSortLabelClick={onSortLabelClick}
                            className="species-table__header-cell species-table__header-cell--number"
                        >
                            <strong style={{ color: TREND_COLORS.increasing }}>
                                Increasing
                            </strong>
                        </SortHeader>
                    </tr>
                </thead>
                <tbody>
                    {rows.length === 0 && (
                        <EmptyRow filters={filters} onReset={onReset} />
                    )}
                    {startIndex > 0 && (
                        <SpacerRow
                            heightPx={getRowOffsetPx(model, startIndex)}
                        />
                    )}
                    {rows.slice(startIndex, endIndex).map((row, offset) => {
                        const index = startIndex + offset
                        if (index === openRowIndex && openPopulationRows) {
                            return (
                                <OpenSpecies
                                    key={row.speciesIndex}
                                    row={row}
                                    species={species[row.speciesIndex]}
                                    descriptions={descriptions}
                                    values={values}
                                    citations={citations}
                                    hasLoadError={hasLoadError}
                                    isStuck={isOpenItemStuck}
                                    rowIndex={index + 2}
                                    widthPx={viewportWidthPx}
                                    populations={populations}
                                    populationRows={openPopulationRows}
                                    yearAxis={getSpeciesYearAxis(
                                        sortedPopulationIndexesBySpecies[
                                            row.speciesIndex
                                        ].map((index) => populations[index])
                                    )}
                                    openPopulationIndex={
                                        openSpecies?.populationIndex ?? null
                                    }
                                    mapHoveredPopulationIndex={
                                        mapHoveredPopulationIndex
                                    }
                                    onClose={onSpeciesClose}
                                    onPopulationClick={(populationIndex) =>
                                        populationIndex ===
                                        openSpecies?.populationIndex
                                            ? onPopulationClose()
                                            : onPopulationOpen(populationIndex)
                                    }
                                    onShowMorePopulations={() =>
                                        onShowMorePopulations(
                                            row.speciesIndex,
                                            openPopulationRows.shownCount,
                                            openPopulationRows
                                                .rowPopulationIndexes.length
                                        )
                                    }
                                />
                            )
                        }
                        return (
                            <SpeciesTableRow
                                key={row.speciesIndex}
                                row={row}
                                name={getSpeciesName(species[row.speciesIndex])}
                                group={species[row.speciesIndex].group}
                                rowIndex={index + 2}
                                onOpen={() =>
                                    onRowOpen(index, row.speciesIndex)
                                }
                            />
                        )
                    })}
                    {endIndex < rows.length && (
                        <SpacerRow
                            heightPx={
                                getTableHeightPx(model) -
                                getRowOffsetPx(model, endIndex)
                            }
                        />
                    )}
                </tbody>
            </table>
        </div>
    )
})

function getOpenDetailHeightPx({
    populationIndex,
    populationRows,
    populations,
    values,
    citations,
    tableWidthPx,
}: {
    populationIndex: number | null
    populationRows: PopulationRowSelection | null
    populations: readonly Population[]
    values: ValuesByYearOffset[] | undefined
    citations: string[] | undefined
    tableWidthPx: number
}): number {
    if (populationIndex === null || !populationRows) return 0
    if (!populationRows.rowPopulationIndexes.includes(populationIndex)) return 0
    return getDetailHeightPx(
        layOutDetailText({
            population: populations[populationIndex],
            values: values?.[populationIndex],
            citation: citations?.[populationIndex],
            widthPx: getDetailChartWidthPx(tableWidthPx),
        })
    )
}

function getOpenPopulationSpanPx(
    openPopulationPosition: number,
    detailHeightPx: number
): { topPx: number; bottomPx: number } | null {
    if (openPopulationPosition === -1) return null
    const topPx =
        ROW_HEIGHT_PX +
        OPEN_SPECIES_BLOCK_HEIGHT_PX +
        getOpenSpeciesPopulationsHeightPx({
            shownRowCount: openPopulationPosition,
            hasMoreRows: false,
        })
    return {
        topPx,
        bottomPx: topPx + POPULATION_ROW_HEIGHT_PX + detailHeightPx,
    }
}

function getOpenItemHeightPx(
    populationRows: PopulationRowSelection,
    detailHeightPx: number
): number {
    const { rowPopulationIndexes, shownCount } = populationRows
    return (
        ROW_HEIGHT_PX +
        detailHeightPx +
        OPEN_SPECIES_BLOCK_HEIGHT_PX +
        getOpenSpeciesPopulationsHeightPx({
            shownRowCount: shownCount,
            hasMoreRows: shownCount < rowPopulationIndexes.length,
        })
    )
}

function getAriaSort(
    column: SortColumn,
    sort: TableSort
): "ascending" | "descending" | undefined {
    if (sort.column !== column) return undefined
    return ARIA_SORT_BY_ORDER[sort.order]
}

function SortHeader({
    column,
    sort,
    isSortable,
    onSortLabelClick,
    className,
    title,
    children,
}: {
    column: SortColumn
    sort: TableSort
    isSortable: boolean
    onSortLabelClick: (column: SortColumn) => void
    className: string
    title?: string
    children: React.ReactNode
}): React.ReactElement {
    if (!isSortable) {
        return (
            <th scope="col" className={className} title={title}>
                <span className="species-table__sort-label">
                    <span className="species-table__sort-text">{children}</span>
                </span>
            </th>
        )
    }
    return (
        <th
            scope="col"
            className={className}
            title={title}
            aria-sort={getAriaSort(column, sort)}
        >
            <button
                type="button"
                className="species-table__sort-label"
                onClick={() => onSortLabelClick(column)}
            >
                <SortIcon column={column} sort={sort} />
                <span className="species-table__sort-text">{children}</span>
            </button>
        </th>
    )
}

function SortIcon({
    column,
    sort,
}: {
    column: SortColumn
    sort: TableSort
}): React.ReactElement {
    if (sort.column !== column) {
        return (
            <FontAwesomeIcon
                icon={faArrowRightArrowLeft}
                rotation={90}
                className="species-table__sort-icon"
                aria-hidden
            />
        )
    }
    return (
        <FontAwesomeIcon
            icon={SORT_ICON_BY_ORDER[sort.order]}
            className="species-table__sort-icon species-table__sort-icon--active"
            aria-hidden
        />
    )
}

function SpacerRow({ heightPx }: { heightPx: number }): React.ReactElement {
    return (
        <tr aria-hidden="true" className="species-table__spacer">
            <td colSpan={4} style={{ height: heightPx }} />
        </tr>
    )
}

function EmptyRow({
    filters,
    onReset,
}: {
    filters: Filters
    onReset: () => void
}): React.ReactElement {
    return (
        <tr>
            <td colSpan={4} className="species-table__empty">
                <p className="species-table__empty-message">
                    {describeEmptyResult(filters)}
                </p>
                <button
                    type="button"
                    className="species-table__empty-reset"
                    onClick={onReset}
                >
                    Reset
                </button>
            </td>
        </tr>
    )
}

function SpeciesTableRow({
    row,
    name,
    group,
    rowIndex,
    onOpen,
}: {
    row: SpeciesRow
    name: string
    group: Group
    rowIndex: number
    onOpen: () => void
}): React.ReactElement {
    return (
        <tr
            className="species-table__row"
            aria-rowindex={rowIndex}
            data-species-index={row.speciesIndex}
            onClick={onOpen}
        >
            <th scope="row" className="species-table__name-cell">
                <div className="species-table__name-content">
                    <FontAwesomeIcon
                        icon={faCaretRight}
                        className="species-table__row-icon"
                        aria-hidden
                    />
                    <button
                        type="button"
                        className="species-table__name"
                        aria-expanded="false"
                    >
                        {name}
                    </button>
                    <span className="species-table__group-icon">
                        <GroupIcon group={group} />
                    </span>
                </div>
            </th>
            <td className="species-table__count-cell">
                {row.populationCount.toLocaleString("en-US")}
            </td>
            <td colSpan={2} className="species-table__share-cell">
                <TrendShareBar counts={row} />
            </td>
        </tr>
    )
}

function findHoveredRow(target: EventTarget): HoveredRow | null {
    if (!(target instanceof Element)) return null
    const speciesRow = target.closest<HTMLElement>("[data-species-index]")
    if (!speciesRow) return null
    const speciesIndex = Number(speciesRow.dataset.speciesIndex)
    const populationRow = target.closest<HTMLElement>("[data-population-index]")
    if (!populationRow) return { speciesIndex, populationIndex: null }
    return {
        speciesIndex,
        populationIndex: Number(populationRow.dataset.populationIndex),
    }
}
