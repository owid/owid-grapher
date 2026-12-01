import { useCallback, useRef, useState } from "react"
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
import { getSpeciesName } from "../core/populationHelpers.js"
import type { Group, Species } from "../core/livingPlanetDataHelpers.js"
import {
    selectSortColumn,
    type SortColumn,
    type SortOrder,
    type SpeciesRow,
    type TableSort,
} from "../core/speciesTableHelpers.js"
import { getRowWindow } from "../core/tableWindowHelpers.js"
import { GroupIcon } from "./GroupIcon.js"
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

export function SpeciesTable({
    rows,
    species,
    sort,
    onSortChange,
}: {
    rows: readonly SpeciesRow[]
    species: readonly Species[]
    sort: TableSort
    onSortChange: (sort: TableSort) => void
}): React.ReactElement {
    const scrollBoxRef = useRef<HTMLDivElement | null>(null)
    const { parentRef: measureRef, height: viewportHeightPx } = useParentSize()
    const setScrollBoxRef = useCallback(
        (element: HTMLDivElement | null) => {
            scrollBoxRef.current = element
            measureRef(element)
        },
        [measureRef]
    )
    const [scrollTopPx, setScrollTopPx] = useState(0)

    const { startIndex, endIndex } = getRowWindow({
        scrollTopPx,
        viewportHeightPx: Math.max(0, viewportHeightPx - HEADER_HEIGHT_PX),
        rowCount: rows.length,
        rowHeightPx: ROW_HEIGHT_PX,
        overscanRowCount: OVERSCAN_ROW_COUNT,
    })
    const isSortable = rows.length >= 2

    const onSortLabelClick = (column: SortColumn): void => {
        if (scrollBoxRef.current) scrollBoxRef.current.scrollTop = 0
        onSortChange(selectSortColumn(sort, column))
    }

    return (
        <div
            ref={setScrollBoxRef}
            className="species-table"
            onScroll={(event) => setScrollTopPx(event.currentTarget.scrollTop)}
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
                        >
                            <strong>Species</strong>{" "}
                            <span className="species-table__header-count">
                                ({rows.length.toLocaleString("en-US")})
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
                    {startIndex > 0 && (
                        <SpacerRow heightPx={startIndex * ROW_HEIGHT_PX} />
                    )}
                    {rows.slice(startIndex, endIndex).map((row, offset) => (
                        <SpeciesTableRow
                            key={row.speciesIndex}
                            row={row}
                            name={getSpeciesName(species[row.speciesIndex])}
                            group={species[row.speciesIndex].group}
                            rowIndex={startIndex + offset + 2}
                        />
                    ))}
                    {endIndex < rows.length && (
                        <SpacerRow
                            heightPx={(rows.length - endIndex) * ROW_HEIGHT_PX}
                        />
                    )}
                </tbody>
            </table>
        </div>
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
    children,
}: {
    column: SortColumn
    sort: TableSort
    isSortable: boolean
    onSortLabelClick: (column: SortColumn) => void
    className: string
    children: React.ReactNode
}): React.ReactElement {
    if (!isSortable) {
        return (
            <th scope="col" className={className}>
                <span className="species-table__sort-label">{children}</span>
            </th>
        )
    }
    return (
        <th
            scope="col"
            className={className}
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

function SpeciesTableRow({
    row,
    name,
    group,
    rowIndex,
}: {
    row: SpeciesRow
    name: string
    group: Group
    rowIndex: number
}): React.ReactElement {
    return (
        <tr className="species-table__row" aria-rowindex={rowIndex}>
            <th scope="row" className="species-table__name-cell">
                <div className="species-table__name-content">
                    <FontAwesomeIcon
                        icon={faCaretRight}
                        className="species-table__row-icon"
                        aria-hidden
                    />
                    <span className="species-table__name">{name}</span>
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
