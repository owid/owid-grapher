import { useLayoutEffect, useMemo, useRef, useState } from "react"
import * as React from "react"
import Markdown from "react-markdown"
import cx from "clsx"
import { Button, Collapse, CollapseProps, Table, Typography } from "antd"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faCaretDown, faCaretRight } from "@fortawesome/free-solid-svg-icons"
import { dayjs, OwidOrigin, OwidSource } from "@ourworldindata/utils"
import { Link } from "./Link.js"
import { plural } from "./variableSearchQuery.js"

/** Above this many, origins and sources start collapsed to a line each */
const MAX_EXPANDED = 10

const ORIGINS_PER_PAGE = 10

type DatasetOrigin = OwidOrigin & { variableIds: number[] }

interface DatasetIndicator {
    id: number
    name: string
    sourceId?: number | null
}

interface DatasetMetadataProps {
    origins: DatasetOrigin[]
    sources: OwidSource[]
    variables: DatasetIndicator[]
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
    { key: "description", label: "Description", kind: "markdown" },
    {
        key: "descriptionSnapshot",
        label: "Snapshot description",
        kind: "markdown",
    },
    { key: "citationFull", label: "Citation", kind: "markdown" },
    { key: "attribution", label: "Attribution", kind: "text" },
    { key: "attributionShort", label: "Short attribution", kind: "text" },
    { key: "urlMain", label: "Page", kind: "url" },
    { key: "urlDownload", label: "Download", kind: "url" },
]

const ALL_FIELDS = [...BYLINE_FIELDS, ...BODY_FIELDS]

/** One origin, standing for its identical copies too */
interface MergedOrigin {
    key: string
    origin: DatasetOrigin
    variableIds: number[]
}

/** The origins with the same title and producer */
interface OriginGroup {
    key: string
    title: string
    producer: string
    origins: MergedOrigin[]
    /** The fields its origins have in common, and those that tell them apart */
    sharedFields: FieldSpec[]
    differingFields: FieldSpec[]
    variableCount: number
}

function fieldText(origin: OwidOrigin, key: OriginField): string {
    const value = origin[key]
    if (value === undefined || value === null) return ""
    if (typeof value === "object")
        return [value.name, value.url].filter(Boolean).join(" ")
    return String(value).trim()
}

/** Merges the identical origins, and groups them by title and producer */
function groupOrigins(origins: DatasetOrigin[]): OriginGroup[] {
    const merged = new Map<string, MergedOrigin>()
    for (const origin of origins) {
        const key = JSON.stringify([
            origin.title,
            origin.producer,
            ...ALL_FIELDS.map((field) => fieldText(origin, field.key)),
        ])
        const existing = merged.get(key)
        if (existing) existing.variableIds.push(...origin.variableIds)
        else
            merged.set(key, {
                key,
                origin,
                variableIds: [...origin.variableIds],
            })
    }

    const groups = new Map<string, MergedOrigin[]>()
    for (const mergedOrigin of merged.values()) {
        const { title = "", producer = "" } = mergedOrigin.origin
        const key = `${title}\n${producer}`
        groups.set(key, [...(groups.get(key) ?? []), mergedOrigin])
    }

    return [...groups].map(([key, groupOrigins]) => {
        const { title = "", producer = "" } = groupOrigins[0].origin
        const isShared = (field: FieldSpec) =>
            new Set(
                groupOrigins.map(({ origin }) => fieldText(origin, field.key))
            ).size === 1
        const isFilled = (field: FieldSpec) =>
            groupOrigins.some(({ origin }) => fieldText(origin, field.key))
        return {
            key,
            title,
            producer,
            origins: groupOrigins,
            sharedFields: ALL_FIELDS.filter(
                (field) => isFilled(field) && isShared(field)
            ),
            differingFields: ALL_FIELDS.filter((field) => !isShared(field)),
            variableCount: new Set(
                groupOrigins.flatMap(({ variableIds }) => variableIds)
            ).size,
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
    if (!text) return <Typography.Text type="secondary">None</Typography.Text>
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

/** The dataset's indicators among `ids`, in the dataset's order */
function indicatorsAmong(
    ids: number[],
    variables: DatasetIndicator[]
): DatasetIndicator[] {
    const wanted = new Set(ids)
    return variables.filter((variable) => wanted.has(variable.id))
}

function IndicatorLink({ indicator }: { indicator: DatasetIndicator }) {
    return (
        <Link
            to={`/variables/${indicator.id}`}
            className="DatasetMetadata__indicator"
            title={indicator.name}
        >
            {indicator.name}
        </Link>
    )
}

/** One indicator a line, each cut to one line with its name on hover */
function IndicatorList({ indicators }: { indicators: DatasetIndicator[] }) {
    return (
        <ul className="DatasetMetadata__indicators">
            {indicators.map((indicator) => (
                <li key={indicator.id}>
                    <IndicatorLink indicator={indicator} />
                </li>
            ))}
        </ul>
    )
}

/**
 * Which of the dataset's indicators cite an origin or source. Most often it's
 * all of them, which the Indicators tab already lists; when it's some, a click
 * lists which.
 */
function IndicatorCount({
    indicators,
    total,
    isOpen,
    onToggle,
}: {
    indicators: DatasetIndicator[]
    total: number
    isOpen: boolean
    onToggle: () => void
}) {
    if (indicators.length === 0)
        return <Typography.Text type="secondary">None</Typography.Text>
    if (indicators.length === 1)
        return <IndicatorLink indicator={indicators[0]} />
    if (indicators.length === total)
        return <>All {plural(total, "indicator")}</>
    return (
        <Button
            type="link"
            size="small"
            className="DatasetMetadata__more"
            icon={
                <FontAwesomeIcon icon={isOpen ? faCaretDown : faCaretRight} />
            }
            onClick={onToggle}
        >
            {indicators.length} of {plural(total, "indicator")}
        </Button>
    )
}

/** An origin's or source's indicators, as a field of its card */
function IndicatorsField({
    ids,
    variables,
}: {
    ids: number[]
    variables: DatasetIndicator[]
}) {
    const [isOpen, setIsOpen] = useState(false)
    const indicators = indicatorsAmong(ids, variables)
    return (
        <>
            <IndicatorCount
                indicators={indicators}
                total={variables.length}
                isOpen={isOpen}
                onToggle={() => setIsOpen(!isOpen)}
            />
            {isOpen && <IndicatorList indicators={indicators} />}
        </>
    )
}

function OriginGroupBody({
    group,
    variables,
}: {
    group: OriginGroup
    variables: DatasetIndicator[]
}) {
    // The table's rows whose indicators are listed under them
    const [openRows, setOpenRows] = useState<string[]>([])
    const toggleRow = (key: string) =>
        setOpenRows((keys) =>
            keys.includes(key)
                ? keys.filter((open) => open !== key)
                : [...keys, key]
        )
    const { origin } = group.origins[0]
    const byline = BYLINE_FIELDS.filter((field) =>
        group.sharedFields.includes(field)
    )
    const rows = BODY_FIELDS.filter((field) =>
        group.sharedFields.includes(field)
    )
    const isSingle = group.origins.length === 1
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
            <dl className="DatasetMetadata__fields">
                {rows.map((field) => (
                    <React.Fragment key={field.key}>
                        <dt>{field.label}</dt>
                        <dd>
                            <OriginValue origin={origin} field={field} />
                        </dd>
                    </React.Fragment>
                ))}
                {isSingle && (
                    <>
                        <dt>Indicators</dt>
                        <dd>
                            <IndicatorsField
                                ids={group.origins[0].variableIds}
                                variables={variables}
                            />
                        </dd>
                    </>
                )}
            </dl>
            {!isSingle && (
                <>
                    <p className="DatasetMetadata__differs">
                        {group.origins.length} origins differ in{" "}
                        {group.differingFields
                            .map((field) => field.label.toLowerCase())
                            .join(", ")}
                        :
                    </p>
                    <Table<MergedOrigin>
                        className="DatasetMetadata__table"
                        size="small"
                        tableLayout="fixed"
                        rowKey="key"
                        dataSource={group.origins}
                        pagination={{
                            pageSize: ORIGINS_PER_PAGE,
                            hideOnSinglePage: true,
                            showSizeChanger: false,
                        }}
                        // A row's indicators are listed under it, across the
                        // table, where their names have room
                        expandable={{
                            expandedRowKeys: openRows,
                            showExpandColumn: false,
                            expandedRowRender: (row) => (
                                <IndicatorList
                                    indicators={indicatorsAmong(
                                        row.variableIds,
                                        variables
                                    )}
                                />
                            ),
                        }}
                        columns={[
                            ...group.differingFields.map((field) => ({
                                key: field.key,
                                title: field.label,
                                render: (_: unknown, row: MergedOrigin) => (
                                    <OriginValue
                                        origin={row.origin}
                                        field={field}
                                    />
                                ),
                            })),
                            {
                                key: "indicators",
                                title: "Indicators",
                                render: (_: unknown, row: MergedOrigin) => (
                                    <IndicatorCount
                                        indicators={indicatorsAmong(
                                            row.variableIds,
                                            variables
                                        )}
                                        total={variables.length}
                                        isOpen={openRows.includes(row.key)}
                                        onToggle={() => toggleRow(row.key)}
                                    />
                                ),
                            },
                        ]}
                    />
                </>
            )}
        </>
    )
}

function SourceBody({
    source,
    variables,
}: {
    source: OwidSource
    variables: DatasetIndicator[]
}) {
    const indicatorIds = variables
        .filter((variable) => variable.sourceId === source.id)
        .map((variable) => variable.id)
    return (
        <dl className="DatasetMetadata__fields">
            {source.dataPublishedBy && (
                <>
                    <dt>Published by</dt>
                    <dd>{source.dataPublishedBy}</dd>
                </>
            )}
            {source.dataPublisherSource && (
                <>
                    <dt>Publisher's source</dt>
                    <dd>{source.dataPublisherSource}</dd>
                </>
            )}
            {source.retrievedDate && (
                <>
                    <dt>Retrieved</dt>
                    <dd>{formatDate(source.retrievedDate)}</dd>
                </>
            )}
            {source.link && (
                <>
                    <dt>Link</dt>
                    <dd>
                        <UrlLink url={source.link} />
                    </dd>
                </>
            )}
            {source.additionalInfo && (
                <>
                    <dt>Additional info</dt>
                    <dd>
                        <MarkdownText text={source.additionalInfo} />
                    </dd>
                </>
            )}
            <dt>Indicators</dt>
            <dd>
                <IndicatorsField ids={indicatorIds} variables={variables} />
            </dd>
        </dl>
    )
}

function panelsOpenAtFirst(items: CollapseProps["items"] = []): string[] {
    return items.length > MAX_EXPANDED
        ? []
        : items.map((item) => String(item.key))
}

/** Where a dataset's data comes from, as the ETL says, which the admin only shows */
export function DatasetMetadata({
    origins,
    sources,
    variables,
}: DatasetMetadataProps) {
    const groups = useMemo(() => groupOrigins(origins), [origins])
    const originVariableCount = new Set(
        origins.flatMap((origin) => origin.variableIds)
    ).size
    const mergedCount = groups.reduce(
        (count, group) => count + group.origins.length,
        0
    )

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
        extra: (
            <span className="DatasetMetadata__panel-count">
                {group.origins.length > 1 &&
                    `${plural(group.origins.length, "origin")} · `}
                {plural(group.variableCount, "indicator")}
            </span>
        ),
        children: <OriginGroupBody group={group} variables={variables} />,
    }))

    const sourceItems: CollapseProps["items"] = sources.map(
        (source, index) => ({
            key: String(source.id ?? index),
            label: (
                <span className="DatasetMetadata__panel-title">
                    {source.name || "Untitled"}
                </span>
            ),
            children: <SourceBody source={source} variables={variables} />,
        })
    )

    return (
        <div className="DatasetMetadata">
            <Typography.Paragraph type="secondary">
                Read-only: all of this comes from the ETL.
            </Typography.Paragraph>

            {origins.length > 0 && (
                <section className="DatasetMetadata__section">
                    <h3 className="DatasetMetadata__heading">Origins</h3>
                    <Typography.Paragraph type="secondary">
                        {plural(origins.length, "origin")}, used by{" "}
                        {plural(originVariableCount, "indicator")}.
                        {mergedCount < origins.length &&
                            " Identical ones are shown once."}
                        {groups.length > MAX_EXPANDED &&
                            " Grouped by title and producer."}
                    </Typography.Paragraph>
                    <Collapse
                        items={originItems}
                        defaultActiveKey={panelsOpenAtFirst(originItems)}
                    />
                </section>
            )}

            {sources.length > 0 && (
                <section className="DatasetMetadata__section">
                    <h3 className="DatasetMetadata__heading">Sources</h3>
                    <Typography.Paragraph type="secondary">
                        {plural(sources.length, "legacy source")}, from before
                        origins.
                    </Typography.Paragraph>
                    <Collapse
                        items={sourceItems}
                        defaultActiveKey={panelsOpenAtFirst(sourceItems)}
                    />
                </section>
            )}
        </div>
    )
}
