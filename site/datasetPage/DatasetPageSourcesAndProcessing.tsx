import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faArrowRight, faDownload } from "@fortawesome/free-solid-svg-icons"
import { SimpleMarkdownText } from "@ourworldindata/components"
import { DatasetSource, DatasetTable } from "@ourworldindata/types"
import { DatasetPageCardList } from "./DatasetPageCardList.js"
import { DatasetPageExpandableRow } from "./DatasetPageExpandableRow.js"
import { DatasetPageSectionWithSideHeading } from "./DatasetPageSectionWithSideHeading.js"
import { SECTION_IDS, sourceAnchorId } from "./datasetPageUtils.js"

const PROCESSING_DESCRIPTION =
    "Preparing this data involves several processing steps. Depending on the data, this can include standardizing country names and world region definitions, converting units, calculating derived indicators such as per capita measures, and adding or adapting metadata such as the name or the description given to an indicator. An indicator can therefore draw on more than one source, for example when we stitch together data from different periods by different producers, or when we calculate per capita measures using population data from a second source."

/** "2026-04-21" -> "2026/04/21", as in the design */
function formatSourceDate(isoDate: string): string {
    return isoDate.replaceAll("-", "/")
}

function SourceDetails({ source }: { source: DatasetSource }) {
    return (
        <div className="dataset-page__details">
            {source.description && (
                <div className="dataset-page__details-text">
                    <SimpleMarkdownText text={source.description} />
                </div>
            )}
            <dl className="dataset-page-sources-and-processing__source-grid">
                <div>
                    <dt>Producer</dt>
                    <dd>{source.producer}</dd>
                </div>
                {source.datePublished && (
                    <div>
                        <dt>Published</dt>
                        <dd>{formatSourceDate(source.datePublished)}</dd>
                    </div>
                )}
                {source.dateAccessed && (
                    <div>
                        <dt>Retrieved on</dt>
                        <dd>{formatSourceDate(source.dateAccessed)}</dd>
                    </div>
                )}
                {source.url && (
                    <div>
                        <dt>Retrieved from</dt>
                        <dd>
                            <a href={source.url}>{source.url}</a>
                        </dd>
                    </div>
                )}
                {source.citation && (
                    <div className="dataset-page-sources-and-processing__source-grid-full">
                        <dt>Citation</dt>
                        <dd>{source.citation}</dd>
                    </div>
                )}
            </dl>
            {source.downloads.length === 1 && (
                <a
                    className="dataset-page-sources-and-processing__source-download"
                    href={source.downloads[0].url}
                    data-track-note="dataset_page_source_download"
                >
                    <FontAwesomeIcon icon={faDownload} />
                    Download
                </a>
            )}
            {source.downloads.length > 1 && (
                <div className="dataset-page-sources-and-processing__source-downloads">
                    <p className="dataset-page-sources-and-processing__source-downloads-title">
                        Download the files we use from this source:
                    </p>
                    <ul>
                        {source.downloads.map((download, i) => (
                            <li key={download.url}>
                                <a
                                    className="dataset-page-sources-and-processing__source-download"
                                    href={download.url}
                                    data-track-note="dataset_page_source_download"
                                >
                                    <FontAwesomeIcon icon={faDownload} />
                                    {download.title ?? `File ${i + 1}`}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    )
}

export function DatasetPageSourcesAndProcessing({
    table,
    openSource,
    onToggleSource,
}: {
    table: DatasetTable
    openSource: number | undefined
    onToggleSource: (sourceIndex: number, isOpen: boolean) => void
}) {
    return (
        <section
            className="dataset-page__section dataset-page-sources-and-processing col-start-2 span-cols-12"
            id={SECTION_IDS.sources}
        >
            <h2 className="dataset-page__section-title">
                Sources and Processing
            </h2>
            <DatasetPageSectionWithSideHeading
                heading="This dataset is based on the following sources"
                isWide
            >
                <DatasetPageCardList
                    className="dataset-page-sources-and-processing__sources"
                    items={table.sources.map((source, index) => (
                        <DatasetPageExpandableRow
                            key={source.title}
                            id={sourceAnchorId(index)}
                            contentId={`${sourceAnchorId(index)}-content`}
                            isOpen={openSource === index}
                            onToggle={(isOpen) => onToggleSource(index, isOpen)}
                            title={source.title}
                            subtitle={
                                source.year
                                    ? `${source.producer}, ${source.year}`
                                    : source.producer
                            }
                        >
                            <SourceDetails source={source} />
                        </DatasetPageExpandableRow>
                    ))}
                />
            </DatasetPageSectionWithSideHeading>
            <DatasetPageSectionWithSideHeading heading="How we process data">
                <p className="dataset-page__body-text">
                    {PROCESSING_DESCRIPTION}
                </p>
                <a
                    className="dataset-page-sources-and-processing__arrow-link"
                    href="https://docs.owid.io/projects/etl/"
                >
                    Read about our data pipeline{" "}
                    <FontAwesomeIcon icon={faArrowRight} />
                </a>
            </DatasetPageSectionWithSideHeading>
        </section>
    )
}
