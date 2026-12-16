import { useEffect, useState } from "react"
import { SimpleMarkdownText } from "@ourworldindata/components"
import {
    DatasetPageData,
    ImageMetadata,
    LinkedAuthor,
} from "@ourworldindata/types"
import { AttachmentsContext } from "../gdocs/AttachmentsContext.js"
import DataPageResearchAndWriting from "../DataPageResearchAndWriting.js"
import { DatasetPageChangelog } from "./DatasetPageChangelog.js"
import { ChartSelection, DatasetPageCharts } from "./DatasetPageCharts.js"
import { DatasetPageHeader } from "./DatasetPageHeader.js"
import { DatasetPageIndicators } from "./DatasetPageIndicators.js"
import { DatasetPageReuse } from "./DatasetPageReuse.js"
import { DatasetPageSourcesAndProcessing } from "./DatasetPageSourcesAndProcessing.js"
import {
    scrollChartListTo,
    scrollToSection,
    SECTION_IDS,
    sourceAnchorId,
} from "./datasetPageUtils.js"

export const DATASET_PAGE_CONTENT_ROOT_ID = "dataset-page-root"
export const DATASET_PAGE_PROPS_KEY = "_OWID_DATASET_PAGE_PROPS"

declare global {
    interface Window {
        [DATASET_PAGE_PROPS_KEY]?: DatasetPageProps
    }
}

export interface DatasetPageProps {
    dataset: DatasetPageData
    /** The owners, for the byline */
    linkedAuthors: LinkedAuthor[]
    /** The owners' photos */
    imageMetadata: Record<string, ImageMetadata>
}

export function DatasetPageContent({
    dataset,
    linkedAuthors,
    imageMetadata,
}: DatasetPageProps) {
    // Only one source is open at a time
    const [openSource, setOpenSource] = useState<number | undefined>()

    // The chart shown in the charts section
    const [chartSelection, setChartSelection] = useState<ChartSelection>({
        chartIndex: 0,
        viewIndex: 0,
    })

    // Set by a reveal. We scroll once the page has redrawn, because revealing
    // moves things: the previously open source closes, the selected chart
    // grows to show its previews.
    const [scrollTarget, setScrollTarget] = useState<{
        sectionId: string
        // Also scroll the charts list to this chart
        chartIndex?: number
    }>()

    useEffect(() => {
        if (!scrollTarget) return
        if (scrollTarget.chartIndex !== undefined)
            scrollChartListTo(scrollTarget.chartIndex)
        scrollToSection(scrollTarget.sectionId)
        setScrollTarget(undefined)
    }, [scrollTarget])

    const toggleSource = (sourceIndex: number, isOpen: boolean): void => {
        setOpenSource(isOpen ? sourceIndex : undefined)
    }

    const revealSource = (sourceIndex: number): void => {
        setOpenSource(sourceIndex)
        setScrollTarget({ sectionId: sourceAnchorId(sourceIndex) })
        window.history.replaceState(null, "", `#${sourceAnchorId(sourceIndex)}`)
    }

    const revealChart = (chartIndex: number): void => {
        setChartSelection({ chartIndex, viewIndex: 0 })
        setScrollTarget({ sectionId: SECTION_IDS.charts, chartIndex })
    }

    // The page shows the first table for now
    const table = dataset.tables[0]

    // Support linking directly to a source, e.g. /datasets/energy/owid-energy#source-3
    useEffect(() => {
        const match = window.location.hash.match(/^#source-(\d+)$/)
        if (!match) return
        const sourceIndex = Number(match[1])
        if (sourceIndex < table.sources.length) revealSource(sourceIndex)
        // oxlint-disable-next-line react-hooks/exhaustive-deps -- only on mount
    }, [])

    return (
        <AttachmentsContext.Provider
            value={{
                linkedAuthors,
                imageMetadata,
                linkedDocuments: {},
                linkedCharts: {},
                linkedIndicators: {},
                tags: [],
            }}
        >
            <div className="dataset-page">
                <DatasetPageHeader dataset={dataset} table={table} />
                <div className="grid grid-cols-12-full-width">
                    {table.description && (
                        <section
                            className="dataset-page__about col-start-2 span-cols-8 col-md-start-2 span-md-cols-12"
                            id={SECTION_IDS.about}
                        >
                            <SimpleMarkdownText text={table.description} />
                        </section>
                    )}
                    {/* Full-width gray band behind the indicator cards */}
                    <div className="dataset-page__indicators-band span-cols-14 grid grid-cols-12-full-width">
                        <DatasetPageIndicators
                            table={table}
                            onSourceClick={revealSource}
                            onChartClick={revealChart}
                        />
                    </div>
                    <DatasetPageCharts
                        table={table}
                        selection={chartSelection}
                        onSelect={setChartSelection}
                    />
                    {dataset.relatedResearch.length > 0 && (
                        <DataPageResearchAndWriting
                            className="dataset-page__section dataset-page__section--bordered dataset-page__research-and-writing col-start-2 span-cols-12"
                            headingClassName="dataset-page__section-title"
                            relatedResearch={dataset.relatedResearch}
                            showExcerpt
                        />
                    )}
                </div>
                <div className="dataset-page__band grid grid-cols-12-full-width">
                    <DatasetPageSourcesAndProcessing
                        table={table}
                        openSource={openSource}
                        onToggleSource={toggleSource}
                    />
                    <DatasetPageChangelog dataset={dataset} />
                    <DatasetPageReuse dataset={dataset} table={table} />
                </div>
            </div>
        </AttachmentsContext.Provider>
    )
}
