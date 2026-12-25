import { useLayoutEffect, useMemo, useRef, useState } from "react"
import * as React from "react"
import * as _ from "lodash-es"
import Markdown from "react-markdown"
import cx from "clsx"
import { Button, Collapse, CollapseProps, Pagination, Typography } from "antd"
import { dayjs, OwidOrigin, OwidSource } from "@ourworldindata/utils"
import { plural } from "./variableSearchQuery.js"

/** Above this many, origins and sources start collapsed to a line each */
const MAX_EXPANDED = 10

/** A card's origins take a line each when closed, and several when open */
const CLOSED_ORIGINS_PER_PAGE = 50
const OPEN_ORIGINS_PER_PAGE = 10

interface DatasetMetadataProps {
    origins: OwidOrigin[]
    sources: OwidSource[]
}

type OriginField = Exclude<keyof OwidOrigin, "id" | "title" | "producer">

interface FieldSpec {
    key: OriginField
    label: string
    kind: "text" | "markdown" | "url" | "date" | "license"
}

/** Shown after the producer, under an origin's title */
const BYLINE_FIELDS: FieldSpec[] = [
    { key: "versionProducer", label: "Version", kind: "text" },
    { key: "datePublished", label: "Published", kind: "date" },
    { key: "dateAccessed", label: "Accessed", kind: "date" },
    { key: "license", label: "License", kind: "license" },
]

const BODY_FIELDS: FieldSpec[] = [
    { key: "titleSnapshot", label: "Snapshot title", kind: "text" },
    {
        key: "descriptionSnapshot",
        label: "Snapshot description",
        kind: "markdown",
    },
    { key: "description", label: "Description", kind: "markdown" },
    { key: "citationFull", label: "Citation", kind: "markdown" },
    { key: "attribution", label: "Attribution", kind: "text" },
    { key: "attributionShort", label: "Short attribution", kind: "text" },
    { key: "urlMain", label: "Page", kind: "url" },
    { key: "urlDownload", label: "Download", kind: "url" },
]

const ALL_FIELDS = [...BYLINE_FIELDS, ...BODY_FIELDS]

/** Describe a snapshot, rather than the data product it's taken from */
const SNAPSHOT_FIELDS: OriginField[] = [
    "titleSnapshot",
    "descriptionSnapshot",
    "dateAccessed",
    "urlDownload",
]

/** The origins with the same title and producer, without identical copies */
interface OriginGroup {
    key: string
    title: string
    producer: string
    origins: OwidOrigin[]
    /** Whether they're different snapshots, each with a title of its own */
    areSnapshots: boolean
    /** Said once, for all of them */
    sharedFields: FieldSpec[]
    /** Said for each */
    ownFields: FieldSpec[]
}

function fieldText(origin: OwidOrigin, key: OriginField): string {
    const value = origin[key]
    if (value === undefined || value === null) return ""
    if (typeof value === "object")
        return [value.name, value.url].filter(Boolean).join(" ")
    return String(value).trim()
}

/** Drops identical origins, and groups the rest by title and producer */
function groupOrigins(origins: OwidOrigin[]): OriginGroup[] {
    const distinct = _.uniqBy(origins, (origin) =>
        JSON.stringify([
            origin.title,
            origin.producer,
            ...ALL_FIELDS.map((field) => fieldText(origin, field.key)),
        ])
    )
    const groups = _.groupBy(
        distinct,
        ({ title = "", producer = "" }) => `${title}\n${producer}`
    )

    return Object.entries(groups).map(([key, origins]) => {
        const { title = "", producer = "" } = origins[0]
        const differ = (key: OriginField) =>
            _.uniqBy(origins, (origin) => fieldText(origin, key)).length > 1
        const areSnapshots = differ("titleSnapshot")
        // Snapshots all list the same fields, even those with equal values
        const [ownFields, sharedFields] = _.partition(
            ALL_FIELDS,
            ({ key }) =>
                differ(key) || (areSnapshots && SNAPSHOT_FIELDS.includes(key))
        )
        return {
            key,
            title,
            producer,
            origins,
            areSnapshots,
            sharedFields,
            ownFields,
        }
    })
}

function formatDate(date: string): string {
    // A year alone stays as it is; a date can come as a full timestamp
    const day = date.slice(0, 10)
    return /^\d{4}-\d{2}-\d{2}$/.test(day)
        ? dayjs(day).format("D MMM YYYY")
        : date
}

/** Long text, cut to a few lines until expanded */
function Clamped({ children }: { children: React.ReactNode }) {
    const ref = useRef<HTMLDivElement>(null)
    const [isOpen, setIsOpen] = useState(false)
    const [isCut, setIsCut] = useState(false)

    useLayoutEffect(() => {
        const element = ref.current
        if (!element || isOpen) return
        const measure = () =>
            setIsCut(element.scrollHeight > element.clientHeight + 1)
        measure()
        // The panel can be resized, which changes what fits
        const observer = new ResizeObserver(measure)
        observer.observe(element)
        return () => observer.disconnect()
    }, [isOpen])

    return (
        <>
            <div
                ref={ref}
                className={cx("DatasetMetadata__clamped", {
                    "DatasetMetadata__clamped--cut": isCut && !isOpen,
                    "DatasetMetadata__clamped--open": isOpen,
                })}
            >
                {children}
            </div>
            {(isCut || isOpen) && (
                <Button
                    type="link"
                    size="small"
                    className="DatasetMetadata__more"
                    onClick={() => setIsOpen(!isOpen)}
                >
                    {isOpen ? "Show less" : "Show more"}
                </Button>
            )}
        </>
    )
}

function MarkdownText({ text }: { text: string }) {
    return (
        <Clamped>
            <div className="DatasetMetadata__markdown">
                <Markdown
                    components={{
                        a: ({ href, children }) => (
                            <a href={href} target="_blank" rel="noopener">
                                {children}
                            </a>
                        ),
                    }}
                >
                    {text}
                </Markdown>
            </div>
        </Clamped>
    )
}

function UrlLink({ url }: { url: string }) {
    return (
        <a
            className="DatasetMetadata__url"
            href={url}
            target="_blank"
            rel="noopener"
            title={url}
        >
            {url.replace(/^https?:\/\//, "")}
        </a>
    )
}

function OriginValue({
    origin,
    field,
}: {
    origin: OwidOrigin
    field: FieldSpec
}) {
    const text = fieldText(origin, field.key)
    switch (field.kind) {
        case "markdown":
            return <MarkdownText text={text} />
        case "url":
            return <UrlLink url={text} />
        case "date":
            return <>{formatDate(text)}</>
        case "license":
            return origin.license?.url ? (
                <a href={origin.license.url} target="_blank" rel="noopener">
                    {origin.license.name}
                </a>
            ) : (
                <>{origin.license?.name}</>
            )
        case "text":
            return <>{text}</>
    }
}

function FieldRow({
    label,
    children,
}: {
    label: string
    children: React.ReactNode
}) {
    return (
        <div className="DatasetMetadata__field">
            <dt>{label}</dt>
            <dd>{children}</dd>
        </div>
    )
}

/** An origin's fields, without the empty ones */
function OriginFields({
    origin,
    fields,
}: {
    origin: OwidOrigin
    fields: FieldSpec[]
}) {
    const [byline, rows] = _.partition(
        fields.filter((field) => fieldText(origin, field.key)),
        (field) => BYLINE_FIELDS.includes(field)
    )
    return (
        <>
            {byline.length > 0 && (
                <div className="DatasetMetadata__byline">
                    {byline.map((field) => (
                        <span
                            key={field.key}
                            className="DatasetMetadata__byline-item"
                        >
                            {field.kind !== "license" && `${field.label} `}
                            <OriginValue origin={origin} field={field} />
                        </span>
                    ))}
                </div>
            )}
            {rows.length > 0 && (
                <dl className="DatasetMetadata__fields">
                    {rows.map((field) => (
                        <FieldRow key={field.key} label={field.label}>
                            <OriginValue origin={origin} field={field} />
                        </FieldRow>
                    ))}
                </dl>
            )}
        </>
    )
}

/** Each of a card's origins, with what isn't said of all of them above */
function GroupedOrigins({ group }: { group: OriginGroup }) {
    const { origins, areSnapshots, ownFields } = group
    const ref = useRef<HTMLDivElement>(null)
    const [page, setPage] = useState(1)
    // Snapshot titles say enough to start closed, which "Origin 1" doesn't
    const pageSize = areSnapshots
        ? CLOSED_ORIGINS_PER_PAGE
        : OPEN_ORIGINS_PER_PAGE
    const start = (page - 1) * pageSize
    const fields = ownFields.filter(
        (field) => !areSnapshots || field.key !== "titleSnapshot"
    )
    const items: CollapseProps["items"] = origins
        .slice(start, start + pageSize)
        .map((origin, index) => ({
            key: String(origin.id),
            label: (
                <span className="DatasetMetadata__origin-title">
                    {areSnapshots
                        ? origin.titleSnapshot || group.title
                        : `Origin ${(start + index + 1).toLocaleString()}`}
                </span>
            ),
            children: <OriginFields origin={origin} fields={fields} />,
        }))
    return (
        <div ref={ref} className="DatasetMetadata__origins">
            <h4 className="DatasetMetadata__origins-heading">
                {plural(origins.length, "origin")}
            </h4>
            <Typography.Paragraph type="secondary">
                The details above apply to all of them. These are specific to
                each:
            </Typography.Paragraph>
            <Collapse
                // A new page starts with its own origins open or closed
                key={page}
                className="DatasetMetadata__origins-list"
                size="small"
                items={items}
                defaultActiveKey={
                    areSnapshots ? [] : items.map((item) => String(item.key))
                }
            />
            <Pagination
                className="DatasetMetadata__pagination"
                size="small"
                current={page}
                pageSize={pageSize}
                total={origins.length}
                hideOnSinglePage
                showSizeChanger={false}
                onChange={(newPage) => {
                    setPage(newPage)
                    ref.current?.scrollIntoView()
                }}
            />
        </div>
    )
}

function OriginGroupBody({ group }: { group: OriginGroup }) {
    return (
        <>
            <OriginFields
                origin={group.origins[0]}
                fields={group.sharedFields}
            />
            {group.origins.length > 1 && <GroupedOrigins group={group} />}
        </>
    )
}

function SourceBody({ source }: { source: OwidSource }) {
    return (
        <dl className="DatasetMetadata__fields">
            {source.dataPublishedBy?.trim() && (
                <FieldRow label="Published by">
                    {source.dataPublishedBy}
                </FieldRow>
            )}
            {source.dataPublisherSource && (
                <FieldRow label="Publisher's source">
                    {source.dataPublisherSource}
                </FieldRow>
            )}
            {source.retrievedDate && (
                <FieldRow label="Retrieved">
                    {formatDate(source.retrievedDate)}
                </FieldRow>
            )}
            {source.link && (
                <FieldRow label="Link">
                    <UrlLink url={source.link} />
                </FieldRow>
            )}
            {source.additionalInfo && (
                <FieldRow label="Additional info">
                    <MarkdownText text={source.additionalInfo} />
                </FieldRow>
            )}
        </dl>
    )
}

function panelsOpenAtFirst(items: CollapseProps["items"] = []): string[] {
    return items.length > MAX_EXPANDED
        ? []
        : items.map((item) => String(item.key))
}

/** Where a dataset's data comes from, as the ETL says, which the admin only shows */
export function DatasetMetadata({ origins, sources }: DatasetMetadataProps) {
    const groups = useMemo(() => groupOrigins(origins), [origins])
    const distinctCount = _.sumBy(groups, (group) => group.origins.length)
    const originNotes = _.compact([
        distinctCount > groups.length && "Grouped by title and producer.",
        distinctCount < origins.length && "Identical ones are shown once.",
    ])

    const originItems: CollapseProps["items"] = groups.map((group) => ({
        key: group.key,
        label: (
            <>
                <span className="DatasetMetadata__panel-title">
                    {group.title || "Untitled"}
                </span>{" "}
                <span className="DatasetMetadata__panel-subtitle">
                    {group.producer}
                </span>
            </>
        ),
        extra: group.origins.length > 1 && (
            <span className="DatasetMetadata__panel-count">
                {plural(group.origins.length, "origin")}
            </span>
        ),
        children: <OriginGroupBody group={group} />,
    }))

    const sourceItems: CollapseProps["items"] = sources.map(
        (source, index) => ({
            key: String(source.id ?? index),
            label: (
                <span className="DatasetMetadata__panel-title">
                    {source.name?.trim() || "Untitled"}
                </span>
            ),
            children: <SourceBody source={source} />,
        })
    )

    return (
        <div className="DatasetMetadata">
            <Typography.Paragraph type="secondary">
                Read-only: all of this comes from the ETL.
            </Typography.Paragraph>

            {origins.length > 0 && (
                <section className="DatasetMetadata__section">
                    <h3 className="DatasetMetadata__heading">
                        Origins ({origins.length.toLocaleString()})
                    </h3>
                    {originNotes.length > 0 && (
                        <Typography.Paragraph type="secondary">
                            {originNotes.join(" ")}
                        </Typography.Paragraph>
                    )}
                    <Collapse
                        className="DatasetMetadata__cards"
                        items={originItems}
                        defaultActiveKey={panelsOpenAtFirst(originItems)}
                    />
                </section>
            )}

            {sources.length > 0 && (
                <section className="DatasetMetadata__section">
                    <h3 className="DatasetMetadata__heading">
                        Legacy sources ({sources.length.toLocaleString()})
                    </h3>
                    <Collapse
                        className="DatasetMetadata__cards"
                        items={sourceItems}
                        defaultActiveKey={panelsOpenAtFirst(sourceItems)}
                    />
                </section>
            )}
        </div>
    )
}
