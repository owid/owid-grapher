import { useMemo, useState } from "react"
import cx from "clsx"
import {
    DatasetChart,
    DatasetTable,
    GRAPHER_PREVIEW_CLASS,
} from "@ourworldindata/types"
import { Url } from "@ourworldindata/utils"
import { GrapherWithFallback } from "../GrapherWithFallback.js"
import { MultiDimEmbed } from "../MultiDimEmbed.js"
import { SiteQueryClientProvider } from "../SiteQueryClientProvider.js"
import { DatasetPageSearchInput } from "./DatasetPageSearchInput.js"
import {
    chartItemId,
    chartThumbnailUrl,
    grapherUrl,
    matchesQuery,
    SECTION_IDS,
} from "./datasetPageUtils.js"

/** A chart in the charts section shows this many previews, one per tab */
const MAX_CHART_PREVIEWS = 3

// The same settings as the previews of the all charts block
const PREVIEW_GRAPHER_CONFIG = { enableKeyboardShortcuts: false }
const MULTI_DIM_PREVIEW_GRAPHER_CONFIG = {
    ...PREVIEW_GRAPHER_CONFIG,
    hideExploreTheDataButton: true,
}

export interface ChartSelection {
    chartIndex: number
    /** The tab, among those of the chart */
    viewIndex: number
}

function ChartListItem({
    id,
    chart,
    isSelected,
    selectedViewIndex,
    onSelect,
}: {
    id: string
    chart: DatasetChart
    isSelected: boolean
    selectedViewIndex?: number
    onSelect: (viewIndex: number) => void
}) {
    return (
        <li
            id={id}
            className={cx("dataset-page-charts__item", {
                "dataset-page-charts__item--selected": isSelected,
            })}
        >
            <button
                type="button"
                className="dataset-page-charts__item-header"
                aria-pressed={isSelected}
                onClick={() => onSelect(0)}
            >
                <span className="dataset-page-charts__item-title">
                    {chart.title}
                </span>
                <span className="dataset-page-charts__item-source">
                    <strong>Source:</strong> {chart.sourceText}
                </span>
            </button>
            {/* The previews, one per tab, show once the chart is selected */}
            {isSelected && (
                <div className="dataset-page-charts__thumbnails">
                    {chart.views
                        .slice(0, MAX_CHART_PREVIEWS)
                        .map((view, viewIndex) => (
                            <button
                                key={view.tab}
                                type="button"
                                className={cx(
                                    "dataset-page-charts__thumbnail",
                                    {
                                        "dataset-page-charts__thumbnail--selected":
                                            selectedViewIndex === viewIndex,
                                    }
                                )}
                                aria-label={`${chart.title}: ${view.label}`}
                                onClick={() => onSelect(viewIndex)}
                            >
                                <img
                                    src={chartThumbnailUrl(
                                        chart.grapherPath,
                                        view.tab
                                    )}
                                    alt=""
                                    loading="lazy"
                                />
                            </button>
                        ))}
                </div>
            )}
        </li>
    )
}

/** The selected chart, rendered like the previews of the all charts block */
function ChartPreview({ chart, tab }: { chart: DatasetChart; tab?: string }) {
    if (chart.isMultiDimView) {
        // A view of a multi-dim is shown on its own, without the dropdowns of the multi-dim
        const url = grapherUrl(chart.grapherPath, {
            ...(tab ? { tab } : {}),
            hideControls: "true",
        })
        return (
            // MultiDimEmbed fetches the multi-dim's config with React Query
            <SiteQueryClientProvider>
                <MultiDimEmbed
                    url={url}
                    chartConfig={MULTI_DIM_PREVIEW_GRAPHER_CONFIG}
                />
            </SiteQueryClientProvider>
        )
    }
    const url = Url.fromURL(grapherUrl(chart.grapherPath, tab ? { tab } : {}))
    return (
        <GrapherWithFallback
            slug={url.slug}
            queryStr={url.queryStr}
            className={GRAPHER_PREVIEW_CLASS}
            isEmbeddedInAnOwidPage
            isPublished
            isEmbeddedInADataPage={false}
            config={PREVIEW_GRAPHER_CONFIG}
        />
    )
}

export function DatasetPageCharts({
    table,
    selection,
    onSelect,
}: {
    table: DatasetTable
    selection: ChartSelection
    onSelect: (selection: ChartSelection) => void
}) {
    const [query, setQuery] = useState("")

    const filteredCharts = useMemo(
        () =>
            table.charts
                .map((chart, index) => ({ chart, index }))
                .filter(({ chart }) =>
                    matchesQuery(query, chart.title, chart.sourceText)
                ),
        [table.charts, query]
    )

    if (table.charts.length === 0) return null

    const preview = table.charts[selection.chartIndex]
    const selectedTab = preview.views[selection.viewIndex]?.tab

    return (
        <section
            className="dataset-page__section dataset-page-charts col-start-2 span-cols-12"
            id={SECTION_IDS.charts}
        >
            <h2 className="dataset-page__section-title">
                Charts based on this dataset
            </h2>
            <DatasetPageSearchInput
                className="dataset-page-search-input--wide"
                value={query}
                onChange={setQuery}
                placeholder="Search charts by name, keyword, or source…"
            />
            <div className="dataset-page-charts__body grid span-cols-12">
                <div className="dataset-page-charts__list-wrapper span-cols-5 span-md-cols-12">
                    {filteredCharts.length > 0 ? (
                        <ul className="dataset-page-charts__list">
                            {filteredCharts.map(({ chart, index }) => (
                                <ChartListItem
                                    key={chart.grapherPath}
                                    id={chartItemId(index)}
                                    chart={chart}
                                    isSelected={selection.chartIndex === index}
                                    selectedViewIndex={selection.viewIndex}
                                    onSelect={(viewIndex) =>
                                        onSelect({
                                            chartIndex: index,
                                            viewIndex,
                                        })
                                    }
                                />
                            ))}
                        </ul>
                    ) : (
                        <p className="dataset-page__no-results">
                            No charts match “{query}”.
                        </p>
                    )}
                </div>
                <div className="dataset-page-charts__preview col-start-6 span-cols-7 col-md-start-1 span-md-cols-12">
                    <ChartPreview
                        // Grapher reads the tab only when it loads, so another tab means a new chart
                        key={`${preview.grapherPath}#${selectedTab}`}
                        chart={preview}
                        tab={selectedTab}
                    />
                </div>
            </div>
        </section>
    )
}
