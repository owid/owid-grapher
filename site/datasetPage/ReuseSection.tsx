import { useState } from "react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faDownload,
    faFileCsv,
    faFileExcel,
    faLayerGroup,
} from "@fortawesome/free-solid-svg-icons"
import { IconDefinition } from "@fortawesome/fontawesome-svg-core"
import { CodeSnippet, RadioButton } from "@ourworldindata/components"
import {
    DatasetDownloadFormat,
    DatasetPageData,
    DatasetTable,
} from "@ourworldindata/types"
import { SectionWithSideHeading } from "./DatasetPageBlocks.js"
import {
    describeTableRows,
    FORMAT_NAMES,
    formatFileSize,
    SECTION_IDS,
} from "./datasetPageUtils.js"

const FORMAT_ICONS: Record<DatasetDownloadFormat, IconDefinition> = {
    csv: faFileCsv,
    xlsx: faFileExcel,
    parquet: faLayerGroup,
}

type LinkVersion = "latest" | "version"

function DownloadSection({
    dataset,
    table,
}: {
    dataset: DatasetPageData
    table: DatasetTable
}) {
    const [linkVersion, setLinkVersion] = useState<LinkVersion>("latest")

    const files = [
        ...table.downloads.map((file) => ({
            label: `${FORMAT_NAMES[file.format]} file`,
            latestUrl: file.latestUrl,
            versionedUrl: file.versionedUrl,
        })),
        ...table.auxiliaryFiles,
    ]
    const latestLinks = files.map((file) => ({
        label: file.label,
        url: file.latestUrl,
    }))
    // Files of this version are only listed if they are published
    const versionedLinks = files.flatMap((file) =>
        file.versionedUrl ? [{ label: file.label, url: file.versionedUrl }] : []
    )

    const renderLinks = (links: { label: string; url: string }[]) => (
        <ul className="dataset-page__file-links">
            {links.map((link) => (
                <li key={link.label}>
                    <a href={link.url} download>
                        <FontAwesomeIcon icon={faDownload} />
                        {link.label}
                    </a>
                </li>
            ))}
        </ul>
    )

    return (
        <>
            <div className="dataset-page__download-block">
                <h4 className="dataset-page__overline">Quick download</h4>
                <p className="dataset-page__body-text dataset-page__body-text--tight">
                    {describeTableRows(table)}
                    <br />
                    {table.numRows.toLocaleString("en-US")} rows ×{" "}
                    {table.numColumns} columns
                </p>
                <div className="dataset-page__download-buttons">
                    {table.downloads.map((file) => (
                        <a
                            key={file.format}
                            className="dataset-page__download-button"
                            href={file.latestUrl}
                            download
                            data-track-note={`dataset_page_download_${file.format}`}
                        >
                            <span className="dataset-page__download-button-format">
                                <FontAwesomeIcon
                                    icon={FORMAT_ICONS[file.format]}
                                />
                            </span>
                            <span className="dataset-page__download-button-text">
                                <span className="dataset-page__download-button-title">
                                    Download {FORMAT_NAMES[file.format]}
                                </span>
                                <span className="dataset-page__download-button-meta">
                                    {formatFileSize(file.sizeBytes)}
                                </span>
                            </span>
                            <FontAwesomeIcon icon={faDownload} />
                        </a>
                    ))}
                </div>
            </div>

            <div
                className="dataset-page__download-block"
                id={SECTION_IDS.advancedDownload}
            >
                <h4 className="dataset-page__overline">
                    Advanced download options
                </h4>
                <RadioButton
                    className="dataset-page__radio"
                    group="dataset-link-version"
                    checked={linkVersion === "latest"}
                    onChange={() => setLinkVersion("latest")}
                    label={
                        <>
                            Get links to the <strong>latest data</strong>. They
                            always give you the newest release.
                        </>
                    }
                />
                {linkVersion === "latest" && renderLinks(latestLinks)}
                {versionedLinks.length > 0 && (
                    <RadioButton
                        className="dataset-page__radio"
                        group="dataset-link-version"
                        checked={linkVersion === "version"}
                        onChange={() => setLinkVersion("version")}
                        label={
                            <>
                                Get links to <strong>this version</strong> (
                                {dataset.version}). They always give you the
                                same data, even if there are newer releases.
                            </>
                        }
                    />
                )}
                {linkVersion === "version" && renderLinks(versionedLinks)}
            </div>

            <div className="dataset-page__download-block">
                <h4 className="dataset-page__overline">Data API</h4>
                <p className="dataset-page__body-text">
                    Use these URLs to programmatically access this dataset.{" "}
                    <a href="https://docs.owid.io/projects/etl/api/">
                        Our documentation provides more information
                    </a>{" "}
                    on how to use the API, and you can find a few code examples
                    there.
                </p>
                <div className="dataset-page__api-urls">
                    <div>
                        <p className="dataset-page__code-label">Source code</p>
                        <CodeSnippet
                            code={dataset.sourceCodeUrl}
                            theme="light"
                        />
                    </div>
                    {dataset.readmeUrl && (
                        <div>
                            <p className="dataset-page__code-label">
                                This page as a text file (README, Markdown)
                            </p>
                            <CodeSnippet
                                code={dataset.readmeUrl}
                                theme="light"
                            />
                        </div>
                    )}
                    {dataset.jsonLdUrl && (
                        <div>
                            <p className="dataset-page__code-label">
                                Machine-readable metadata (JSON-LD)
                            </p>
                            <CodeSnippet
                                code={dataset.jsonLdUrl}
                                theme="light"
                            />
                        </div>
                    )}
                </div>
            </div>
        </>
    )
}

export function ReuseSection({
    dataset,
    table,
}: {
    dataset: DatasetPageData
    table: DatasetTable
}) {
    return (
        <section
            className="dataset-page__section dataset-page__section--bordered col-start-2 span-cols-12"
            id={SECTION_IDS.reuse}
        >
            <SectionWithSideHeading heading="Reuse this work" headingLevel={2}>
                <p className="dataset-page__body-text dataset-page__reuse-text">
                    Our World in Data collects and republishes this data; it is
                    not the original producer. The licenses of the original
                    sources still apply; each source above links to the
                    producer's site, where its terms are stated. It is your
                    responsibility to check that your use of the data is
                    permitted by them, and to credit the sources correctly.
                </p>
            </SectionWithSideHeading>
            {table.citation && (
                <SectionWithSideHeading heading="How to cite this data">
                    <CodeSnippet code={table.citation} theme="light" />
                </SectionWithSideHeading>
            )}
            <SectionWithSideHeading
                heading="Download"
                id={SECTION_IDS.download}
            >
                <DownloadSection dataset={dataset} table={table} />
            </SectionWithSideHeading>
        </section>
    )
}
