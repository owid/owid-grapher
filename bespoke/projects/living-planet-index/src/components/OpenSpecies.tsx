import cx from "clsx"
import { faCaretRight } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"

import type {
    DescriptionsByScientificName,
    Population,
    RedListStatus,
    Species,
    ValuesByYearOffset,
} from "../core/livingPlanetDataHelpers.js"
import {
    countCreditLines,
    countDescriptionLines,
    fitDescription,
    fitRedListLine,
    RED_LIST_PREFIX,
    formatAssessmentYear,
    getDescriptionState,
    getPhotoCredit,
    getSpeciesPhotoUrl,
    getTextColumnWidthPx,
    WIKIPEDIA_LINK_TEXT,
    type CreditLink,
    type DescriptionState,
    type PhotoCredit,
} from "../core/openSpeciesHelpers.js"
import { OPEN_SPECIES_COLOR } from "../core/constants.js"
import { getSpeciesName } from "../core/populationHelpers.js"
import type { SpeciesRow } from "../core/speciesTableHelpers.js"
import type {
    PopulationRowSelection,
    YearAxis,
} from "../core/populationRowsHelpers.js"
import { GroupIcon } from "./GroupIcon.js"
import { PopulationRows } from "./PopulationRows.js"
import { RedListBadge } from "./RedListBadge.js"
import { TrendShareBar } from "./TrendShareBar.js"

export function OpenSpecies({
    row,
    species,
    descriptions,
    values,
    citations,
    hasLoadError,
    isStuck,
    rowIndex,
    widthPx,
    populations,
    populationRows,
    yearAxis,
    onClose,
    onShowMorePopulations,
    openPopulationIndex,
    mapHoveredPopulationIndex,
    onPopulationClick,
}: {
    row: SpeciesRow
    species: Species
    descriptions: DescriptionsByScientificName | undefined
    values: ValuesByYearOffset[] | undefined
    citations: string[] | undefined
    hasLoadError: boolean
    isStuck: boolean
    rowIndex: number
    widthPx: number
    populations: readonly Population[]
    populationRows: PopulationRowSelection
    yearAxis: YearAxis
    onClose: () => void
    onShowMorePopulations: () => void
    openPopulationIndex: number | null
    mapHoveredPopulationIndex: number | null
    onPopulationClick: (populationIndex: number) => void
}): React.ReactElement {
    return (
        <tr
            className={cx("open-species", {
                "open-species--stuck": isStuck,
            })}
            aria-rowindex={rowIndex}
            data-species-index={row.speciesIndex}
        >
            <td
                colSpan={4}
                className="open-species__item"
                style={{ color: OPEN_SPECIES_COLOR }}
            >
                <table className="open-species__table">
                    <colgroup>
                        <col className="species-table__col-name" />
                        <col className="species-table__col-studies" />
                        <col className="species-table__col-declining" />
                        <col className="species-table__col-increasing" />
                    </colgroup>
                    <tbody>
                        <tr
                            className="open-species__pinned-row"
                            onClick={onClose}
                        >
                            <th
                                scope="row"
                                className="species-table__name-cell open-species__pinned-cell"
                            >
                                <div
                                    className="open-species__name-content"
                                    style={{ color: OPEN_SPECIES_COLOR }}
                                >
                                    <FontAwesomeIcon
                                        icon={faCaretRight}
                                        rotation={90}
                                        className="open-species__caret"
                                        aria-hidden
                                    />
                                    <button
                                        type="button"
                                        className="open-species__name"
                                        aria-expanded="true"
                                    >
                                        {getSpeciesName(species)}
                                    </button>
                                    <span className="open-species__group-icon">
                                        <GroupIcon group={species.group} />
                                    </span>
                                </div>
                            </th>
                            <td className="species-table__count-cell open-species__pinned-cell">
                                {row.populationCount.toLocaleString("en-US")}
                            </td>
                            <td
                                colSpan={2}
                                className="species-table__share-cell open-species__pinned-cell"
                            >
                                <TrendShareBar counts={row} />
                            </td>
                        </tr>
                        <tr>
                            <td
                                colSpan={4}
                                className="open-species__block-cell"
                            >
                                <SpeciesBlock
                                    species={species}
                                    descriptions={descriptions}
                                    hasLoadError={hasLoadError}
                                    widthPx={widthPx}
                                />
                            </td>
                        </tr>
                        <tr>
                            <td
                                colSpan={4}
                                className="open-species__populations-cell"
                            >
                                <PopulationRows
                                    populations={populations}
                                    shownPopulationIndexes={populationRows.rowPopulationIndexes.slice(
                                        0,
                                        populationRows.shownCount
                                    )}
                                    rowCount={
                                        populationRows.rowPopulationIndexes
                                            .length
                                    }
                                    axis={yearAxis}
                                    values={values}
                                    citations={citations}
                                    tableWidthPx={widthPx}
                                    openPopulationIndex={openPopulationIndex}
                                    mapHoveredPopulationIndex={
                                        mapHoveredPopulationIndex
                                    }
                                    onShowMore={onShowMorePopulations}
                                    onPopulationClick={onPopulationClick}
                                />
                            </td>
                        </tr>
                    </tbody>
                </table>
            </td>
        </tr>
    )
}

function SpeciesBlock({
    species,
    descriptions,
    hasLoadError,
    widthPx,
}: {
    species: Species
    descriptions: DescriptionsByScientificName | undefined
    hasLoadError: boolean
    widthPx: number
}): React.ReactElement {
    const { photo } = species
    const credit = photo ? getPhotoCredit(photo) : null
    const textColumnWidthPx = getTextColumnWidthPx(widthPx)
    const creditLineCount = credit
        ? countCreditLines(credit, textColumnWidthPx)
        : 0

    return (
        <div className="open-species__block">
            {photo ? (
                <img
                    className="open-species__photo"
                    src={getSpeciesPhotoUrl(photo)}
                    alt=""
                />
            ) : (
                <div className="open-species__photo-placeholder">
                    <GroupIcon group={species.group} />
                </div>
            )}
            <div className="open-species__text">
                {hasLoadError && (
                    <p className="open-species__load-error">
                        Some data for this species couldn't load. Reload the
                        page to try again.
                    </p>
                )}
                <Description
                    state={getDescriptionState(
                        descriptions,
                        species.scientificName
                    )}
                    maxWidthPx={textColumnWidthPx}
                    maxLineCount={countDescriptionLines(
                        creditLineCount + (species.redListStatus ? 1 : 0)
                    )}
                />
                {(species.redListStatus || credit) && (
                    <div className="open-species__attribution">
                        {species.redListStatus && (
                            <RedListLine
                                status={species.redListStatus}
                                maxWidthPx={textColumnWidthPx}
                            />
                        )}
                        {credit && (
                            <p className="open-species__credit">
                                <PhotoCreditLine credit={credit} />
                            </p>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}

function Description({
    state,
    maxWidthPx,
    maxLineCount,
}: {
    state: DescriptionState
    maxWidthPx: number
    maxLineCount: number
}): React.ReactElement | null {
    if (state.status === "loading") return null
    if (state.status === "missing") {
        return (
            <p className="open-species__description">
                No description available for this species.
            </p>
        )
    }
    const { fullLines, lastLineTextBeforeLink } = fitDescription({
        text: state.description.firstParagraph,
        maxWidthPx,
        maxLineCount,
    })
    return (
        <p className="open-species__description">
            {fullLines.map((line, index) => (
                <span key={index} className="open-species__description-line">
                    {line}
                </span>
            ))}
            <span className="open-species__description-line">
                {lastLineTextBeforeLink}
                <a
                    className="open-species__wikipedia-link"
                    href={state.wikipediaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    {WIKIPEDIA_LINK_TEXT}
                </a>
            </span>
        </p>
    )
}

function PhotoCreditLine({
    credit,
}: {
    credit: PhotoCredit
}): React.ReactElement {
    const { author, source, licence } = credit
    return (
        <>
            <strong>Photo:</strong>{" "}
            {author && (
                <>
                    <CreditAnchor link={author} /> /{" "}
                </>
            )}
            <CreditAnchor link={source} />,{" "}
            {licence.url ? (
                <CreditAnchor link={{ text: licence.text, url: licence.url }} />
            ) : (
                licence.text
            )}
        </>
    )
}

function CreditAnchor({ link }: { link: CreditLink }): React.ReactElement {
    return (
        <a href={link.url} target="_blank" rel="noopener noreferrer">
            {link.text}
        </a>
    )
}

function RedListLine({
    status,
    maxWidthPx,
}: {
    status: RedListStatus
    maxWidthPx: number
}): React.ReactElement {
    const { showPrefix, showYear } = fitRedListLine(status, maxWidthPx)
    return (
        <p className="open-species__red-list">
            {showPrefix && (
                <span className="open-species__red-list-label">
                    {RED_LIST_PREFIX}
                </span>
            )}
            <RedListBadge category={status.category} />
            {showYear && status.assessmentYear !== null && (
                <span className="open-species__red-list-year">
                    {formatAssessmentYear(status.assessmentYear)}
                </span>
            )}
        </p>
    )
}
