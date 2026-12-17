import * as _ from "lodash-es"
import * as React from "react"
import cx from "clsx"
import { ExpandableToggle } from "../ExpandableToggle/ExpandableToggle.js"
import { DisplaySource, formatSourceDate } from "@ourworldindata/utils"
import type { TrackNote } from "@ourworldindata/types"
import { SimpleMarkdownText } from "../SimpleMarkdownText.js"
import { CodeSnippet } from "../CodeSnippet/CodeSnippet.js"
import { REUSE_THIS_WORK_SECTION_ID } from "../SharedDataPageConstants.js"
import { makeLinks } from "../IndicatorKeyData/IndicatorKeyData.js"

export interface IndicatorSourcesProps {
    sources: DisplaySource[]
    isEmbeddedInADataPage?: boolean // true by default
    hideReuseThisWorkText?: boolean
    hideTeasers?: boolean
    /** Called when an expandable source toggle is expanded or collapsed.
     * `index` is the position of the source among the deduplicated sources. */
    onSourceToggle?: (
        source: DisplaySource,
        index: number,
        isOpen: boolean
    ) => void
    retrievedFromTrackNote?: TrackNote
    descriptionTrackNote?: TrackNote
    dodTrackNote?: string
    /** Open links in a new tab, e.g. when rendered inside an iframe whose
     *  host page can't be navigated away from. */
    openLinksInNewTab?: boolean
}

export const IndicatorSources = (props: IndicatorSourcesProps) => {
    const isEmbeddedInADataPage = props.isEmbeddedInADataPage ?? true
    const uniqueSources = _.uniqBy(props.sources, "label")

    return (
        <div
            className={cx("indicator-sources", {
                "indicator-sources--single": uniqueSources.length === 1,
            })}
        >
            {uniqueSources.map((source: DisplaySource, idx: number) => {
                const content = (
                    <SourceContent
                        source={source}
                        isEmbeddedInADataPage={isEmbeddedInADataPage}
                        hideReuseThisWorkText={props.hideReuseThisWorkText}
                        retrievedFromTrackNote={props.retrievedFromTrackNote}
                        descriptionTrackNote={props.descriptionTrackNote}
                        dodTrackNote={props.dodTrackNote}
                        openLinksInNewTab={props.openLinksInNewTab}
                    />
                )
                const useExpandableToggle =
                    source.description ||
                    source.citation ||
                    source.indicatorReferences
                return useExpandableToggle ? (
                    <ExpandableToggle
                        key={source.label}
                        label={source.label}
                        content={content}
                        hasTeaser={!props.hideTeasers}
                        onToggle={
                            props.onSourceToggle
                                ? (isOpen) =>
                                      props.onSourceToggle?.(
                                          source,
                                          idx,
                                          isOpen
                                      )
                                : undefined
                        }
                    />
                ) : (
                    <NonExpandable
                        key={source.label}
                        label={source.label}
                        content={hasKeyInfo(source) ? content : undefined}
                    />
                )
            })}
        </div>
    )
}

/** A source with too little to say to be worth folding away */
const NonExpandable = (props: {
    label: string
    /** Left out for a source that has only a name */
    content?: React.ReactNode
}) => {
    return (
        <div
            className={cx("NonExpandable", {
                "NonExpandable--title-only": !props.content,
            })}
        >
            <h4 className="NonExpandable__title">{props.label}</h4>
            {props.content && (
                <div className="NonExpandable__content">{props.content}</div>
            )}
        </div>
    )
}

/** Whether a source has anything to show besides its name and description */
const hasKeyInfo = (source: DisplaySource): boolean =>
    !!(
        source.dataPublishedBy ||
        formatSourceDate(source.retrievedOn, "MMMM D, YYYY") ||
        source.retrievedFrom ||
        source.citation ||
        source.indicatorReferences
    )

const SourceContent = (props: {
    source: DisplaySource
    isEmbeddedInADataPage: boolean
    hideReuseThisWorkText?: boolean
    retrievedFromTrackNote?: TrackNote
    descriptionTrackNote?: TrackNote
    dodTrackNote?: string
    openLinksInNewTab?: boolean
}) => {
    const { source } = props
    const retrievedOn = formatSourceDate(source.retrievedOn, "MMMM D, YYYY")
    const { retrievedFrom, citation, indicatorReferences } = source
    const showKeyInfo = hasKeyInfo(source)
    return (
        <div className="source">
            {source.description && (
                <div className="description">
                    <SimpleMarkdownText
                        text={source.description.trim()}
                        dataTrackNote={props.descriptionTrackNote}
                        dodTrackNote={props.dodTrackNote}
                        openLinksInNewTab={props.openLinksInNewTab}
                    />
                </div>
            )}
            {showKeyInfo && (
                <div className="source-key-data-blocks">
                    {source.dataPublishedBy && (
                        <div className="source-key-data source-key-data--span-2">
                            <div className="source-key-data__title">
                                Data published by
                            </div>
                            <div className="source-key-data__content">
                                <SimpleMarkdownText
                                    text={source.dataPublishedBy.trim()}
                                    dataTrackNote={props.descriptionTrackNote}
                                    dodTrackNote={props.dodTrackNote}
                                    openLinksInNewTab={props.openLinksInNewTab}
                                />
                            </div>
                        </div>
                    )}
                    {retrievedOn && (
                        <div
                            className={cx("source-key-data", {
                                "source-key-data--span-2": !retrievedFrom,
                            })}
                        >
                            <div className="source-key-data__title">
                                Retrieved on
                            </div>
                            <div className="source-key-data__content">
                                {retrievedOn}
                            </div>
                        </div>
                    )}
                    {indicatorReferences?.map((reference, i) => (
                        <div
                            key={i}
                            className="source-key-data source-key-data--span-2"
                        >
                            <div className="source-key-data__title">
                                {reference.label}
                            </div>
                            <div className="source-key-data__content">
                                {reference.retrievedFrom && (
                                    <div>
                                        Retrieved from{" "}
                                        {makeLinks({
                                            link: reference.retrievedFrom,
                                            trackNote:
                                                props.retrievedFromTrackNote,
                                            openLinksInNewTab:
                                                props.openLinksInNewTab,
                                        })}
                                    </div>
                                )}
                                {reference.citation && (
                                    <CodeSnippet
                                        code={reference.citation.trim()}
                                        theme="light"
                                        useMarkdown={true}
                                    />
                                )}
                            </div>
                        </div>
                    ))}
                    {retrievedFrom && (
                        <div
                            className={cx("source-key-data", {
                                "source-key-data--span-2": !retrievedOn,
                            })}
                        >
                            <div className="source-key-data__title">
                                Retrieved from
                            </div>
                            <div className="source-key-data__content">
                                {makeLinks({
                                    link: retrievedFrom,
                                    trackNote: props.retrievedFromTrackNote,
                                    openLinksInNewTab: props.openLinksInNewTab,
                                })}
                            </div>
                        </div>
                    )}
                    {citation && (
                        <div className="source-key-data source-key-data-citation source-key-data--span-2">
                            <div className="source-key-data__title">
                                Citation
                            </div>
                            <div className="source-key-data__content">
                                This is the citation of the original data
                                obtained from the source, prior to any
                                processing or adaptation by Our World in Data.{" "}
                                {props.isEmbeddedInADataPage &&
                                    !props.hideReuseThisWorkText && (
                                        <>
                                            To cite data downloaded from this
                                            page, please use the suggested
                                            citation given in{" "}
                                            <a
                                                href={`#${REUSE_THIS_WORK_SECTION_ID}`}
                                            >
                                                Reuse This Work
                                            </a>{" "}
                                            below.
                                        </>
                                    )}
                                <CodeSnippet
                                    code={citation.trim()}
                                    theme="light"
                                    useMarkdown={true}
                                />
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
