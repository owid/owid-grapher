import { useState } from "react"
import { faMinus, faPlus } from "@fortawesome/free-solid-svg-icons"
import { Button, SimpleMarkdownText } from "@ourworldindata/components"
import { DatasetPageData } from "@ourworldindata/types"
import { DatasetPageSectionWithSideHeading } from "./DatasetPageSectionWithSideHeading.js"
import { scrollToSection, SECTION_IDS } from "./datasetPageUtils.js"

/** The changelog shows this many of its latest entries, and the rest on request */
const MAX_CHANGELOG_ENTRIES = 5

export function DatasetPageChangelog({
    dataset,
}: {
    dataset: DatasetPageData
}) {
    const [showAll, setShowAll] = useState(false)
    if (dataset.changelog.length === 0) return null
    // The entries come newest first
    const entries = showAll
        ? dataset.changelog
        : dataset.changelog.slice(0, MAX_CHANGELOG_ENTRIES)
    return (
        <section
            className="dataset-page__section dataset-page-changelog dataset-page__section--bordered col-start-2 span-cols-12"
            id={SECTION_IDS.changelog}
        >
            <DatasetPageSectionWithSideHeading
                heading="Changelog"
                headingLevel={2}
            >
                <div className="dataset-page-changelog__entries">
                    {entries.map((entry) => (
                        <div
                            key={entry.date}
                            className="dataset-page-changelog__entry"
                        >
                            <h4 className="dataset-page-changelog__date">
                                <time dateTime={entry.date}>{entry.date}</time>:
                            </h4>
                            <ul>
                                {entry.changes.map((change) => (
                                    <li key={change}>
                                        <SimpleMarkdownText
                                            text={change}
                                            useParagraphs={false}
                                        />
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
                {dataset.changelog.length > MAX_CHANGELOG_ENTRIES && (
                    <Button
                        className="dataset-page__expand-button"
                        theme="solid-light-blue"
                        icon={showAll ? faMinus : faPlus}
                        iconPosition="left"
                        text={
                            showAll
                                ? "Show fewer entries"
                                : `Show all ${dataset.changelog.length} entries`
                        }
                        onClick={() => {
                            // Hiding the older entries makes the page shorter, so stay at the changelog
                            if (showAll) scrollToSection(SECTION_IDS.changelog)
                            setShowAll(!showAll)
                        }}
                    />
                )}
            </DatasetPageSectionWithSideHeading>
        </section>
    )
}
