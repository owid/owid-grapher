import { ReactNode, useMemo, useState } from "react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faArrowDown, faMinus, faPlus } from "@fortawesome/free-solid-svg-icons"
import { Button, SimpleMarkdownText } from "@ourworldindata/components"
import {
    DatasetChart,
    DatasetIndicator,
    DatasetIndicatorGroup,
    DatasetTable,
    INDEX_COLUMNS_GROUP_ID,
} from "@ourworldindata/types"
import { DatasetPageCardList } from "./DatasetPageCardList.js"
import { DatasetPageExpandableRow } from "./DatasetPageExpandableRow.js"
import { DatasetPageSearchInput } from "./DatasetPageSearchInput.js"
import {
    chartThumbnailUrl,
    matchesQuery,
    SECTION_IDS,
    sourceAnchorId,
} from "./datasetPageUtils.js"

/** An indicator lists this many of its charts, and the rest on request */
const MAX_INDICATOR_CHARTS = 5

/** A chart that uses an indicator */
interface IndicatorChart {
    key: string
    title: string
    /** The thumbnail of the chart's first tab */
    thumbnailUrl: string
    /** Position of the chart in the charts section */
    chartIndex: number
}

function IndicatorDetails({
    indicator,
    charts,
    sourceIndexByTitle,
    onSourceClick,
    onChartClick,
}: {
    indicator: DatasetIndicator
    /** All the charts of the table */
    charts: DatasetChart[]
    sourceIndexByTitle: Map<string, number>
    onSourceClick: (sourceIndex: number) => void
    onChartClick: (chartIndex: number) => void
}) {
    const sourceNames = indicator.sourceNames ?? []
    // The charts that use this indicator, with their position in the charts section
    const indicatorCharts = charts.flatMap(
        (chart, chartIndex): IndicatorChart[] => {
            if (!chart.indicatorShortNames.includes(indicator.shortName))
                return []
            return [
                {
                    key: chart.grapherPath,
                    title: chart.title,
                    thumbnailUrl: chartThumbnailUrl(
                        chart.grapherPath,
                        chart.views[0]?.tab
                    ),
                    chartIndex,
                },
            ]
        }
    )
    const [showAllCharts, setShowAllCharts] = useState(false)
    const visibleCharts = showAllCharts
        ? indicatorCharts
        : indicatorCharts.slice(0, MAX_INDICATOR_CHARTS)
    return (
        <div className="dataset-page__details">
            {indicator.descriptionLong && (
                <div className="dataset-page__details-text">
                    <SimpleMarkdownText text={indicator.descriptionLong} />
                </div>
            )}
            <dl className="dataset-page-indicators__details-meta">
                <div>
                    <dt>Name</dt>
                    <dd>
                        <code>{indicator.shortName}</code>
                    </dd>
                </div>
                {indicator.unit && (
                    <div>
                        <dt>Unit</dt>
                        <dd>{indicator.unit}</dd>
                    </div>
                )}
                {indicator.dateRange && (
                    <div>
                        <dt>Date range</dt>
                        <dd>{indicator.dateRange}</dd>
                    </div>
                )}
            </dl>
            {sourceNames.length > 0 && (
                <>
                    <h4 className="dataset-page-indicators__details-heading">
                        This data is based on the following sources:
                    </h4>
                    <ul className="dataset-page-indicators__details-sources">
                        {sourceNames.map((name) => {
                            const sourceIndex = sourceIndexByTitle.get(name)
                            return (
                                <li key={name}>
                                    {sourceIndex === undefined ? (
                                        name
                                    ) : (
                                        <a
                                            href={`#${sourceAnchorId(sourceIndex)}`}
                                            onClick={(e) => {
                                                e.preventDefault()
                                                onSourceClick(sourceIndex)
                                            }}
                                        >
                                            {name}
                                            <FontAwesomeIcon
                                                icon={faArrowDown}
                                            />
                                        </a>
                                    )}
                                </li>
                            )
                        })}
                    </ul>
                </>
            )}
            {indicatorCharts.length > 0 && (
                <>
                    <h4 className="dataset-page-indicators__details-heading">
                        Charts with this indicator:
                    </h4>
                    <ul className="dataset-page-indicators__details-charts">
                        {visibleCharts.map((chart) => (
                            <li key={chart.key}>
                                <a
                                    href={`#${SECTION_IDS.charts}`}
                                    onClick={(e) => {
                                        e.preventDefault()
                                        onChartClick(chart.chartIndex)
                                    }}
                                >
                                    <img
                                        src={chart.thumbnailUrl}
                                        alt=""
                                        loading="lazy"
                                    />
                                    <span>{chart.title}</span>
                                </a>
                            </li>
                        ))}
                    </ul>
                    {indicatorCharts.length > MAX_INDICATOR_CHARTS && (
                        <Button
                            className="dataset-page__expand-button"
                            theme="solid-light-blue"
                            icon={showAllCharts ? faMinus : faPlus}
                            iconPosition="left"
                            text={
                                showAllCharts
                                    ? "Show fewer charts"
                                    : `Show all ${indicatorCharts.length} charts`
                            }
                            onClick={() => setShowAllCharts(!showAllCharts)}
                        />
                    )}
                </>
            )}
        </div>
    )
}

function IndicatorGroup({
    group,
    query,
    charts,
    sourceIndexByTitle,
    onSourceClick,
    onChartClick,
    search,
}: {
    group: DatasetIndicatorGroup
    query: string
    charts: DatasetChart[]
    sourceIndexByTitle: Map<string, number>
    onSourceClick: (sourceIndex: number) => void
    onChartClick: (chartIndex: number) => void
    /** A search bar shown under the group's title, which stays when nothing matches */
    search?: ReactNode
}) {
    // Only one indicator per group is open at a time
    const [openIndicator, setOpenIndicator] = useState<string | undefined>()
    const indicators = group.indicators.filter((indicator) =>
        matchesQuery(
            query,
            indicator.title,
            indicator.description,
            indicator.unit,
            indicator.shortName,
            ...(indicator.sourceNames ?? [])
        )
    )
    if (indicators.length === 0 && !search) return null

    // The index columns have nothing to open, so they are a plain list
    if (group.id === INDEX_COLUMNS_GROUP_ID)
        return (
            <div className="dataset-page-indicators__group">
                <h3 className="dataset-page-indicators__group-title">
                    {group.title}
                </h3>
                <dl className="dataset-page-indicators__index-columns">
                    {indicators.map((indicator) => (
                        <div key={indicator.shortName}>
                            <dt>{indicator.title}</dt>
                            {indicator.description && (
                                <dd>
                                    <SimpleMarkdownText
                                        text={indicator.description}
                                        useParagraphs={false}
                                    />
                                </dd>
                            )}
                        </div>
                    ))}
                </dl>
            </div>
        )

    return (
        <div className="dataset-page-indicators__group">
            <h3 className="dataset-page-indicators__group-title">
                {group.title}
            </h3>
            {search}
            {indicators.length > 0 && (
                <DatasetPageCardList
                    items={indicators.map((indicator) => (
                        <DatasetPageExpandableRow
                            key={indicator.shortName}
                            contentId={`indicator-${indicator.shortName}`}
                            isOpen={openIndicator === indicator.shortName}
                            onToggle={(isOpen) =>
                                setOpenIndicator(
                                    isOpen ? indicator.shortName : undefined
                                )
                            }
                            title={indicator.title}
                            subtitle={indicator.description}
                        >
                            <IndicatorDetails
                                indicator={indicator}
                                charts={charts}
                                sourceIndexByTitle={sourceIndexByTitle}
                                onSourceClick={onSourceClick}
                                onChartClick={onChartClick}
                            />
                        </DatasetPageExpandableRow>
                    ))}
                />
            )}
        </div>
    )
}

export function DatasetPageIndicators({
    table,
    onSourceClick,
    onChartClick,
}: {
    table: DatasetTable
    onSourceClick: (sourceIndex: number) => void
    onChartClick: (chartIndex: number) => void
}) {
    const [query, setQuery] = useState("")
    const sourceIndexByTitle = useMemo(
        () => new Map(table.sources.map((source, i) => [source.title, i])),
        [table.sources]
    )
    // The search sits under the title of the indicators and only filters them, not the index columns
    const indexGroups = table.indicatorGroups.filter(
        (group) => group.id === INDEX_COLUMNS_GROUP_ID
    )
    const searchableGroups = table.indicatorGroups.filter(
        (group) => group.id !== INDEX_COLUMNS_GROUP_ID
    )
    const hasResults = searchableGroups.some((group) =>
        group.indicators.some((indicator) =>
            matchesQuery(
                query,
                indicator.title,
                indicator.description,
                indicator.unit,
                indicator.shortName,
                ...(indicator.sourceNames ?? [])
            )
        )
    )
    return (
        <section
            className="dataset-page__section dataset-page-indicators col-start-2 span-cols-8 col-md-start-2 span-md-cols-12"
            id={SECTION_IDS.indicators}
        >
            <h2 className="dataset-page__section-title">
                Indicators in this dataset
            </h2>
            {indexGroups.map((group) => (
                <IndicatorGroup
                    key={group.id}
                    group={group}
                    query=""
                    charts={table.charts}
                    sourceIndexByTitle={sourceIndexByTitle}
                    onSourceClick={onSourceClick}
                    onChartClick={onChartClick}
                />
            ))}
            {searchableGroups.map((group, i) => (
                <IndicatorGroup
                    key={group.id}
                    group={group}
                    query={query}
                    charts={table.charts}
                    sourceIndexByTitle={sourceIndexByTitle}
                    onSourceClick={onSourceClick}
                    onChartClick={onChartClick}
                    search={
                        i === 0 && (
                            <DatasetPageSearchInput
                                value={query}
                                onChange={setQuery}
                                placeholder="Search for an indicator name, title, unit, source, or producer…"
                            />
                        )
                    }
                />
            ))}
            {!hasResults && (
                <p className="dataset-page__no-results">
                    No indicators match “{query}”.
                </p>
            )}
        </section>
    )
}
