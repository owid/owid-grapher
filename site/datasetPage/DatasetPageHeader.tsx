import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faDownload } from "@fortawesome/free-solid-svg-icons"
import { SimpleMarkdownText } from "@ourworldindata/components"
import { DatasetPageData, DatasetTable } from "@ourworldindata/types"
import {
    describeTableRows,
    FORMAT_NAMES,
    formatFileSize,
    scrollToSection,
    SECTION_IDS,
} from "./datasetPageUtils.js"

export function DatasetPageHeader({
    dataset,
    table,
}: {
    dataset: DatasetPageData
    table: DatasetTable
}) {
    // The first two producers, in the order of the sources list
    const producers = [...new Set(table.sources.map((s) => s.producer))]
    const shownProducers = producers.slice(0, 2)
    const numOtherSources = table.sources.filter(
        (source) => !shownProducers.includes(source.producer)
    ).length
    // Parquet is only offered further down, with the other download options
    const quickDownloads = table.downloads.filter(
        (file) => file.format !== "parquet"
    )

    return (
        <header className="dataset-page-header grid grid-cols-12-full-width">
            <div className="dataset-page-header__main col-start-2 span-cols-8 col-md-start-2 span-md-cols-12">
                <h1 className="dataset-page-header__title">{dataset.title}</h1>
                <p className="dataset-page-header__description">
                    <SimpleMarkdownText
                        text={dataset.description}
                        useParagraphs={false}
                    />
                </p>
                {dataset.managedBy && (
                    <p className="dataset-page-header__byline">
                        <span className="dataset-page-header__byline-label">
                            Managed by:
                        </span>
                        {dataset.managedBy.imageUrl ? (
                            <img
                                className="dataset-page-header__avatar"
                                src={dataset.managedBy.imageUrl}
                                alt=""
                                width={24}
                                height={24}
                            />
                        ) : (
                            <span
                                className="dataset-page-header__avatar"
                                aria-hidden
                            >
                                {dataset.managedBy.name
                                    .split(" ")
                                    .map((part) => part[0])
                                    .join("")}
                            </span>
                        )}
                        {dataset.managedBy.url ? (
                            <a href={dataset.managedBy.url}>
                                {dataset.managedBy.name}
                            </a>
                        ) : (
                            dataset.managedBy.name
                        )}
                    </p>
                )}
                {shownProducers.length > 0 && (
                    <p className="dataset-page-header__byline">
                        <span className="dataset-page-header__byline-label">
                            Sources:
                        </span>
                        {numOtherSources > 0 ? (
                            <>
                                {shownProducers.join(", ")}, and{" "}
                                <a
                                    href={`#${SECTION_IDS.sources}`}
                                    onClick={(e) => {
                                        e.preventDefault()
                                        scrollToSection(SECTION_IDS.sources)
                                    }}
                                >
                                    {numOtherSources} more{" "}
                                    {numOtherSources === 1
                                        ? "source"
                                        : "sources"}
                                </a>
                            </>
                        ) : (
                            shownProducers.join(" and ")
                        )}
                    </p>
                )}
                <dl className="dataset-page-header__key-info">
                    {table.dateRange && (
                        <div>
                            <dt>Date range</dt>
                            <dd>{table.dateRange}</dd>
                        </div>
                    )}
                    <div>
                        <dt>Number of indicators</dt>
                        <dd>
                            <a href={`#${SECTION_IDS.indicators}`}>
                                {table.numIndicators} indicators
                            </a>
                        </dd>
                    </div>
                    {dataset.lastUpdated && (
                        <div>
                            <dt>Last updated</dt>
                            <dd>
                                {dataset.changelog.length > 0 ? (
                                    <a href={`#${SECTION_IDS.changelog}`}>
                                        {dataset.lastUpdated}
                                    </a>
                                ) : (
                                    dataset.lastUpdated
                                )}
                            </dd>
                        </div>
                    )}
                    {dataset.nextUpdate && (
                        <div>
                            <dt>Next expected update</dt>
                            <dd>{dataset.nextUpdate}</dd>
                        </div>
                    )}
                </dl>
            </div>
            <aside className="dataset-page-header__quick-download col-start-10 span-cols-4 col-md-start-2 span-md-cols-12">
                <div className="dataset-page__overline">Quick download</div>
                <h2 className="dataset-page-header__quick-download-title">
                    Download the dataset
                </h2>
                <p className="dataset-page-header__quick-download-description">
                    {describeTableRows(table)}
                </p>
                <div className="dataset-page-header__quick-download-buttons">
                    {quickDownloads.map((file) => (
                        <a
                            key={file.format}
                            className="dataset-page__download-button"
                            href={file.latestUrl}
                            download
                            data-track-note={`dataset_page_quick_download_${file.format}`}
                        >
                            <span>
                                <span className="dataset-page-header__quick-download-label">
                                    Download {FORMAT_NAMES[file.format]}
                                </span>{" "}
                                <span className="dataset-page-header__quick-download-meta">
                                    {formatFileSize(file.sizeBytes)}
                                </span>
                            </span>
                            <FontAwesomeIcon icon={faDownload} />
                        </a>
                    ))}
                </div>
                <div className="dataset-page-header__quick-download-links">
                    <a href={`#${SECTION_IDS.advancedDownload}`}>
                        Advanced download
                    </a>
                    <a href={`#${SECTION_IDS.reuse}`}>How to cite</a>
                </div>
            </aside>
        </header>
    )
}
