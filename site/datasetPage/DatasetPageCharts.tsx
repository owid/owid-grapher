import { useMemo, useState } from "react"
import cx from "clsx"
import { DatasetChart, DatasetTable } from "@ourworldindata/types"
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
    const selectedView = preview.views[selection.viewIndex]
    const iframeSrc = grapherUrl(preview.grapherPath, {
        ...(selectedView ? { tab: selectedView.tab } : {}),
        // A view of a multi-dim is shown on its own, without the dropdowns of the multi-dim
        ...(preview.isMultiDimView ? { hideControls: "true" } : {}),
    })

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
                    <iframe
                        key={iframeSrc}
                        className="dataset-page-charts__iframe"
                        src={iframeSrc}
                        title={preview.title}
                        loading="lazy"
                        allow="web-share; clipboard-write"
                    />
                </div>
            </div>
        </section>
    )
}
