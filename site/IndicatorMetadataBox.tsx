import {
    faCaretDown,
    faCaretUp,
    faQuoteRight,
} from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    DATAPAGE_SOURCES_AND_PROCESSING_SECTION_ID,
    SimpleMarkdownText,
    IndicatorSources,
    ExpandableToggle,
    CitationOptions,
    type CitationFormat,
    makeSource,
    INDICATOR_PROCESSING_SECTION_ID,
    REUSE_THIS_WORK_SECTION_ID,
    MetadataBoxExpander,
    MetadataBoxToggleButton,
    MetadataBoxSection,
    MetadataBoxKeyData,
    MetadataBoxKeyDataRow,
    makeDateRange,
    makeDateRangeLabel,
    makeLastUpdated,
    makeNextUpdate,
    getHeadingId,
} from "@ourworldindata/components"
import {
    CHART_LICENSES,
    DEFAULT_CHART_LICENSE,
    ArchiveContext,
    DataPageDataV2,
    FaqEntryData,
    LicenseOption,
    OwidEnrichedGdocBlock,
} from "@ourworldindata/types"
import cx from "clsx"
import { useEffect, useRef, useState } from "react"
import {
    formatAttributions,
    prepareSourcesForDisplay,
    getIndicatorCitations,
    spansToUnformattedPlainText,
} from "@ourworldindata/utils"
import AvatarByline from "./gdocs/components/AvatarByline.js"
import { ArticleBlocks } from "./gdocs/components/ArticleBlocks.js"
import { getProducerDocsLabel, splitDescriptionKey } from "./datapageUtils.js"
import { SiteAnalytics } from "./SiteAnalytics.js"

const analytics = new SiteAnalytics()

interface FaqQuestion {
    id: string
    question: string
    answer: OwidEnrichedGdocBlock[]
}

// FAQs arrive as a flat block list — each question is a heading followed by its
// answer blocks. Split on headings so each question can render as its own toggle.
function groupFaqsByQuestion(blocks: OwidEnrichedGdocBlock[]): FaqQuestion[] {
    const questions: FaqQuestion[] = []
    for (const block of blocks) {
        if (block.type === "heading") {
            questions.push({
                // Same ids as ArticleBlock, so links to the old layout still work
                id: getHeadingId(block),
                question: spansToUnformattedPlainText(block.text),
                answer: [],
            })
        } else if (questions.length > 0) {
            const answer = questions[questions.length - 1].answer
            if (block.type === "expandable-paragraph") {
                // Flatten expandable paragraphs into the main answer, since the question is already hidden behind a toggle.
                answer.push(...block.items)
            } else {
                answer.push(block)
            }
        }
    }
    return questions
}

// Not every supported browser opens closed <details> for a link into them.
function revealMetadataTarget(root: Element, hash: string): HTMLElement | null {
    if (!hash.startsWith("#")) return null
    let id: string
    try {
        id = decodeURIComponent(hash.slice(1))
    } catch {
        return null
    }
    const target = document.getElementById(id)
    if (!target || !root.contains(target)) return null
    let details = target.closest("details")
    while (details && root.contains(details)) {
        details.open = true
        details = details.parentElement?.closest("details") ?? null
    }
    return target
}

// For links to the fragment already in the URL, which fire no hashchange
function openDetailsAroundLinkTarget(event: React.MouseEvent): void {
    const link = (event.target as Element).closest("a")
    const href = link?.getAttribute("href")
    if (href) revealMetadataTarget(event.currentTarget, href)
}

function IndicatorDataDetails({
    datapageData,
}: {
    datapageData: DataPageDataV2
}): React.ReactElement | null {
    const { unit, dateRange, lastUpdated, nextUpdate } = datapageData
    const formattedDateRange = makeDateRange({ dateRange })
    if (!unit && !formattedDateRange && !lastUpdated && !nextUpdate) return null
    return (
        <MetadataBoxSection
            title="Data details"
            className="indicator-metadata-box__data-details"
        >
            <MetadataBoxKeyData>
                {unit && (
                    <MetadataBoxKeyDataRow label="Unit">
                        {unit}
                    </MetadataBoxKeyDataRow>
                )}
                {formattedDateRange && (
                    <MetadataBoxKeyDataRow
                        label={makeDateRangeLabel({ dateRange })}
                    >
                        {formattedDateRange}
                    </MetadataBoxKeyDataRow>
                )}
                {lastUpdated && (
                    <MetadataBoxKeyDataRow label="Last updated">
                        {makeLastUpdated({ lastUpdated })}
                    </MetadataBoxKeyDataRow>
                )}
                {nextUpdate && (
                    <MetadataBoxKeyDataRow label="Next expected update">
                        {makeNextUpdate({ nextUpdate })}
                    </MetadataBoxKeyDataRow>
                )}
            </MetadataBoxKeyData>
        </MetadataBoxSection>
    )
}

function IndicatorFaqs({
    descriptionProcessing,
    faqEntries,
    license,
}: {
    descriptionProcessing: string | undefined
    faqEntries: FaqEntryData | undefined
    license?: LicenseOption
}): React.ReactElement {
    const faqQuestions = groupFaqsByQuestion(faqEntries?.faqs ?? [])

    return (
        <MetadataBoxSection
            title="Frequently asked questions"
            id="faqs"
            className="metadata-box-section--faqs"
        >
            {descriptionProcessing && (
                <ExpandableToggle
                    label="How did Our World in Data process this data?"
                    id={INDICATOR_PROCESSING_SECTION_ID}
                    content={
                        <div className="indicator-metadata-box__processing-notes">
                            <SimpleMarkdownText
                                text={descriptionProcessing}
                                dataTrackNote="processing_link"
                                dodTrackNote="processing"
                            />
                        </div>
                    }
                    onToggle={(isOpen) =>
                        analytics.logExpandableToggle(
                            "how_owid_processed_data",
                            isOpen
                        )
                    }
                />
            )}
            {faqQuestions.map((faq) => (
                <ExpandableToggle
                    key={faq.id}
                    id={faq.id}
                    label={faq.question}
                    content={
                        <ArticleBlocks
                            blocks={faq.answer}
                            containerType="datapage"
                        />
                    }
                    onToggle={(isOpen) =>
                        analytics.logExpandableToggle(
                            // The question itself, kept short for the event
                            faq.question.slice(0, 100),
                            isOpen
                        )
                    }
                />
            ))}
            <IndicatorReuseQuestion license={license} />
        </MetadataBoxSection>
    )
}

function IndicatorProducerDocs({
    datapageData,
}: {
    datapageData: DataPageDataV2
}): React.ReactElement | null {
    if (!datapageData.descriptionFromProducer) return null
    return (
        <MetadataBoxSection title="Documentation from data sources">
            <ExpandableToggle
                label={getProducerDocsLabel(datapageData)}
                content={
                    <div className="indicator-metadata-box__producer-docs">
                        <SimpleMarkdownText
                            text={datapageData.descriptionFromProducer}
                            dataTrackNote="producer_link"
                            dodTrackNote="producer_documentation"
                        />
                    </div>
                }
                onToggle={(isOpen) =>
                    analytics.logExpandableToggle(
                        "producer_documentation",
                        isOpen
                    )
                }
            />
        </MetadataBoxSection>
    )
}

function IndicatorDataSources({
    datapageData,
}: {
    datapageData: DataPageDataV2
}): React.ReactElement {
    const sourcesForDisplay = prepareSourcesForDisplay({
        origins: datapageData.origins,
        source: datapageData.source,
    })
    return (
        <MetadataBoxSection
            title="Data sources"
            id={DATAPAGE_SOURCES_AND_PROCESSING_SECTION_ID}
        >
            <IndicatorSources
                sources={sourcesForDisplay}
                retrievedFromTrackNote="retrieved_from"
                descriptionTrackNote="source_link"
                dodTrackNote="data_sources"
                hideTeasers
                onSourceToggle={(_source, index, isOpen) =>
                    analytics.logExpandableToggle(
                        `data_source_${index + 1}`,
                        isOpen
                    )
                }
            />
        </MetadataBoxSection>
    )
}

// The citation in several formats; the short one is the "Data source" row
function IndicatorCiteButton({
    citations,
}: {
    citations: Partial<Record<CitationFormat, string>>
}): React.ReactElement {
    const [isOpen, setIsOpen] = useState(false)
    // Old links to the removed "How to cite" section land here, with the citation shown
    useEffect(() => {
        const openForHash = (): void => {
            if (window.location.hash === `#${REUSE_THIS_WORK_SECTION_ID}`)
                setIsOpen(true)
        }
        openForHash()
        window.addEventListener("hashchange", openForHash)
        return () => window.removeEventListener("hashchange", openForHash)
    }, [])
    return (
        <div
            className="indicator-metadata-box__cite"
            id={REUSE_THIS_WORK_SECTION_ID}
        >
            <button
                type="button"
                className="indicator-metadata-box__cite-button"
                aria-expanded={isOpen}
                onClick={() => setIsOpen(!isOpen)}
            >
                <FontAwesomeIcon icon={faQuoteRight} />
                Cite
            </button>
            {isOpen && (
                <CitationOptions
                    citations={citations}
                    onCopy={(format) =>
                        analytics.logSiteClick(
                            "copy_citation",
                            `citation_cite_button_${format}`
                        )
                    }
                />
            )}
        </div>
    )
}

function IndicatorReuseQuestion({
    license,
}: {
    license?: LicenseOption
}): React.ReactElement {
    const ccBy = CHART_LICENSES[DEFAULT_CHART_LICENSE]
    const chartLicense =
        license && license !== DEFAULT_CHART_LICENSE
            ? CHART_LICENSES[license]
            : undefined
    return (
        <ExpandableToggle
            label="Can I reuse the content on this page?"
            content={
                <p>
                    {chartLicense && (
                        <>
                            The chart on this page is an exception: it is
                            licensed under{" "}
                            <a href={chartLicense.url}>
                                {chartLicense.name} 4.0
                            </a>
                            , as its data producer requires.{" "}
                        </>
                    )}
                    Unless otherwise stated, the charts, text, and data produced
                    by Our World in Data are licensed under{" "}
                    <a href={ccBy.url}>CC BY 4.0</a>. You may reuse them for any
                    purpose, provided that you give appropriate credit and
                    comply with the license terms. Data from third-party
                    producers remains subject to their own license terms, which
                    may be more restrictive. Please check and follow those
                    terms, and cite the producers appropriately.
                </p>
            }
            onToggle={(isOpen) =>
                analytics.logExpandableToggle("reuse_content", isOpen)
            }
        />
    )
}

export default function IndicatorMetadataBox({
    datapageData,
    faqEntries,
    id,
    canonicalUrl,
    archiveContext,
}: {
    datapageData: DataPageDataV2
    id?: string
    faqEntries: FaqEntryData | undefined
    canonicalUrl: string
    archiveContext: ArchiveContext | undefined
}): React.ReactElement {
    // Owners of the dataset backing this indicator. For now we show a single
    // indicator's owners; multi-indicator charts will get a separate metadata
    // expander per indicator, so we don't merge owners across datasets here.
    const owners = datapageData.owners?.[0]?.owners ?? []

    const descriptionProcessing = datapageData.descriptionProcessing?.trim()
    const attribution = formatAttributions(datapageData.attributions ?? [])
    const sourceString = makeSource({
        attribution,
        owidProcessingLevel: datapageData.owidProcessingLevel,
        processingId: descriptionProcessing
            ? INDICATOR_PROCESSING_SECTION_ID
            : null,
    })

    const citations = getIndicatorCitations({
        indicatorTitle: datapageData.title,
        origins: datapageData.origins,
        source: datapageData.source,
        attributions: datapageData.attributions ?? [],
        attributionShort: datapageData.attributionShort,
        titleVariant: datapageData.titleVariant,
        owidProcessingLevel: datapageData.owidProcessingLevel,
        citationUrl: archiveContext?.archiveUrl ?? canonicalUrl,
        archivalDate: archiveContext?.archivalDate,
    })

    // Only the start of a long descriptionKey is shown above the fold; the
    // rest goes inside the <details> so that it works without JavaScript and
    // browsers auto-expand it when in-page search matches hidden text.
    const { preview: descriptionKeyPreview, remainder: descriptionKeyRest } =
        splitDescriptionKey(datapageData.descriptionKey ?? "")

    const detailsRef = useRef<HTMLDetailsElement | null>(null)
    const rootRef = useRef<HTMLDivElement | null>(null)
    useEffect(() => {
        const revealHashTarget = (): void => {
            const root = rootRef.current
            if (!root) return
            const target = revealMetadataTarget(root, window.location.hash)
            // Fragment navigation may have run while the target was hidden.
            target?.scrollIntoView()
        }
        revealHashTarget()
        window.addEventListener("hashchange", revealHashTarget)
        return () => window.removeEventListener("hashchange", revealHashTarget)
    }, [])
    // Not useId(): the client hydrates only part of the server-rendered page,
    // so generated ids wouldn't match
    const detailsId = id ? `${id}-details` : undefined

    return (
        <div
            className="metadata-box indicator-metadata-box"
            id={id}
            ref={rootRef}
            onClick={openDetailsAroundLinkTarget}
        >
            <div className="indicator-metadata-box__header">
                <h2 className="indicator-metadata-box__title">
                    {datapageData.title.title}
                    {datapageData.titleVariant && (
                        <span className="indicator-metadata-box__title-variant">
                            {datapageData.titleVariant}
                        </span>
                    )}
                </h2>
                <MetadataBoxToggleButton
                    detailsRef={detailsRef}
                    detailsId={detailsId}
                />
            </div>
            <MetadataBoxKeyData>
                {datapageData.descriptionShort && (
                    <MetadataBoxKeyDataRow
                        label="Description"
                        isFullWidth
                        isLabelScreenReaderOnly
                    >
                        <SimpleMarkdownText
                            text={datapageData.descriptionShort}
                            dodTrackNote="key_data"
                        />
                    </MetadataBoxKeyDataRow>
                )}
                {owners.length > 0 && (
                    <MetadataBoxKeyDataRow
                        label="Managed by"
                        className="indicator-metadata-box__managed-by"
                    >
                        <AvatarByline
                            authors={owners}
                            showInitialsWithoutPhoto
                        />
                    </MetadataBoxKeyDataRow>
                )}
                {sourceString && (
                    <MetadataBoxKeyDataRow
                        label="Data source"
                        labelClassName="metadata-box-key-data__key--source"
                    >
                        {sourceString}
                    </MetadataBoxKeyDataRow>
                )}
            </MetadataBoxKeyData>
            {citations.short && (
                <IndicatorCiteButton
                    citations={{
                        short: citations.short,
                        full: citations.long,
                        bibtex: citations.bibtex,
                    }}
                />
            )}
            <MetadataBoxExpander
                className={cx({
                    "indicator-metadata-box__expander--has-preview":
                        descriptionKeyPreview,
                })}
                detailsRef={detailsRef}
                detailsId={detailsId}
                showMoreIcon={faCaretDown}
                showLessIcon={faCaretUp}
                preview={
                    descriptionKeyPreview ? (
                        <>
                            <h2 className="indicator-metadata-box__description-key-title">
                                What you should know about this data
                            </h2>
                            <SimpleMarkdownText
                                text={descriptionKeyPreview}
                                dataTrackNote="wysk_link"
                                dodTrackNote="wysk/preview"
                            />
                        </>
                    ) : undefined
                }
                onToggle={(isOpen) =>
                    analytics.logSiteClick(
                        isOpen ? "expand_metadata_box" : "collapse_metadata_box"
                    )
                }
            >
                {descriptionKeyRest && (
                    <div className="metadata-box-expander__remainder metadata-box-expander__prose">
                        <SimpleMarkdownText
                            text={descriptionKeyRest}
                            dataTrackNote="wysk_link"
                            dodTrackNote="wysk/expanded"
                        />
                    </div>
                )}
                <IndicatorDataDetails datapageData={datapageData} />
                <IndicatorFaqs
                    descriptionProcessing={descriptionProcessing}
                    faqEntries={faqEntries}
                    license={datapageData.license}
                />
                <IndicatorProducerDocs datapageData={datapageData} />
                <IndicatorDataSources datapageData={datapageData} />
            </MetadataBoxExpander>
        </div>
    )
}
