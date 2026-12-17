import { useEffect, useState } from "react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faChartColumn,
    faMagnifyingGlass,
    faChartLine,
    faEarthAmericas,
    faTable,
    type IconDefinition,
} from "@fortawesome/free-solid-svg-icons"
import { GRAPHER_DYNAMIC_THUMBNAIL_URL } from "../../settings/clientSettings.mjs"
import {
    viewThumbnailUrl,
    type ConfigureWithAiView,
} from "./configureWithAiView.js"
import type {
    HistoryEntry,
    PanelState,
    PanelStore,
} from "./configureWithAiStore.js"

const SLOW_AFTER_SECONDS = 10

// Search 404s on staging servers, so link to the live site
const searchUrl = (query: string): string =>
    `https://ourworldindata.org/search?q=${encodeURIComponent(query)}`

const BAR_TABS = [
    "discrete-bar",
    "stacked-discrete-bar",
    "stacked-bar",
    "marimekko",
]

const compact = new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumSignificantDigits: 3,
})

/** A table value as short as it can be, in the terms of the column it's sorted by */
function formatPreviewValue(
    value: number | null,
    column: NonNullable<ConfigureWithAiView["tableSort"]>["column"] | undefined
): string {
    if (value === null) return "–"
    const sign = column === "change" && value > 0 ? "+" : ""
    const unit = column === "relativeChange" ? "%" : ""
    return `${sign}${compact.format(value)}${unit}`
}

/**
 * A table view drawn as a small live table, since the thumbnail service
 * can't draw tables: the first rows, with the view's filter and sort
 */
function TablePreview({ view }: { view: ConfigureWithAiView }) {
    const preview = view.tablePreview
    if (!preview) return null
    const column = view.tableSort?.column
    return (
        <span className="viewfinder__table-preview" aria-hidden>
            <span className="viewfinder__table-preview-row viewfinder__table-preview-head">
                <span>
                    {preview.total} {preview.total === 1 ? "row" : "rows"}
                </span>
                <span>{preview.year}</span>
            </span>
            {preview.rows.slice(0, 4).map((row) => (
                <span
                    key={row.entity}
                    className="viewfinder__table-preview-row"
                >
                    <span className="viewfinder__table-preview-entity">
                        {row.entity}
                    </span>
                    <span>{formatPreviewValue(row.value, column)}</span>
                </span>
            ))}
        </span>
    )
}

const iconForTab = (tab: string): IconDefinition =>
    tab === "table"
        ? faTable
        : tab === "map"
          ? faEarthAmericas
          : BAR_TABS.includes(tab)
            ? faChartColumn
            : faChartLine

/** While the model works, and when it fails or finds nothing */
export function RequestStatus({
    state,
    ask,
}: {
    state: PanelState
    ask: (query: string) => void
}) {
    const { request } = state
    const [now, setNow] = useState(Date.now)
    const started = request.status === "thinking" ? request.started : 0
    const elapsed = started ? Math.max(0, (now - started) / 1000) : 0

    useEffect(() => {
        if (!started) return
        const timer = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(timer)
    }, [started])

    return (
        <>
            <p className="viewfinder__status" role="status">
                {request.status === "thinking"
                    ? elapsed >= SLOW_AFTER_SECONDS
                        ? "Taking longer than usual…"
                        : "Finding views…"
                    : state.isBusy
                      ? "Loading this view…"
                      : ""}
            </p>
            {request.status === "thinking" && (
                <div className="viewfinder__placeholders" aria-hidden>
                    <span />
                    <span />
                    <span />
                </div>
            )}
            {request.status === "error" && (
                <div className="viewfinder__message">
                    <p>{request.message} The chart hasn't changed.</p>
                    <button
                        className="viewfinder__text-button"
                        type="button"
                        onClick={() => ask(request.query)}
                    >
                        Try again
                    </button>
                </div>
            )}
            {request.status === "empty" && (
                <div className="viewfinder__message">
                    <p>
                        No view of this chart matches.
                        {request.interpretation && ` ${request.interpretation}`}
                    </p>
                    <a
                        className="viewfinder__search-link"
                        href={searchUrl(request.searchQuery ?? request.query)}
                    >
                        <FontAwesomeIcon icon={faMagnifyingGlass} />
                        Search for “{request.searchQuery ?? request.query}”
                    </a>
                </div>
            )}
        </>
    )
}

/**
 * The answer's views, one per row: a small preview, what it shows and how
 * it was worked out. The one on the chart is outlined; any other is one
 * click away.
 */
export function ViewChoices({
    store,
    entry,
    isBusy,
}: {
    store: PanelStore
    entry: HistoryEntry
    isBusy: boolean
}) {
    return (
        <ul className="viewfinder__views">
            {entry.views.map((view, index) => (
                <li key={index}>
                    <ViewPreview
                        slug={store.slug}
                        view={view}
                        isActive={index === entry.active}
                        disabled={isBusy}
                        onClick={() => store.selectView(index)}
                    />
                </li>
            ))}
        </ul>
    )
}

function ViewPreview({
    slug,
    view,
    isActive,
    disabled,
    onClick,
}: {
    slug: string
    view: ConfigureWithAiView
    isActive: boolean
    disabled: boolean
    onClick: () => void
}) {
    const src = viewThumbnailUrl(GRAPHER_DYNAMIC_THUMBNAIL_URL, slug, view)
    const [hasFailed, setHasFailed] = useState(false)
    const description = [view.note, view.facts && `${view.facts}.`]
        .filter(Boolean)
        .join(" ")
    return (
        <button
            className="viewfinder__view"
            type="button"
            aria-pressed={isActive}
            disabled={disabled}
            onClick={onClick}
        >
            {view.tablePreview ? (
                <TablePreview view={view} />
            ) : src && !hasFailed ? (
                <img
                    className="viewfinder__view-image"
                    src={src}
                    alt=""
                    loading="lazy"
                    onError={() => setHasFailed(true)}
                />
            ) : (
                <span className="viewfinder__view-icon" aria-hidden>
                    <FontAwesomeIcon icon={iconForTab(view.tab)} />
                </span>
            )}
            <span className="viewfinder__view-text">
                <span className="viewfinder__view-label">{view.label}</span>
                {description && (
                    <span className="viewfinder__view-description">
                        {description}
                    </span>
                )}
            </span>
        </button>
    )
}
