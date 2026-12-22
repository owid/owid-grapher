import { useEffect, useLayoutEffect, useRef, useState } from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faArrowRight,
    faChartColumn,
    faMagnifyingGlass,
    faChartLine,
    faEarthAmericas,
    faTable,
    faPlus,
    faMinus,
    type IconDefinition,
} from "@fortawesome/free-solid-svg-icons"
import { GRAPHER_DYNAMIC_THUMBNAIL_URL } from "../../settings/clientSettings.mjs"
import {
    viewThumbnailUrl,
    type ConfigureWithAiView,
} from "./configureWithAiView.js"
import {
    ARRIVAL,
    arrivalTimes,
    type HistoryEntry,
    type PanelState,
    type PanelStore,
} from "./configureWithAiStore.js"
import { useOtherCharts } from "./otherCharts.js"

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
    const currency = column === "gdp" || column === "gdpPerCapita" ? "$" : ""
    return `${sign}${currency}${compact.format(value)}${unit}`
}

/**
 * A table view drawn as a small live table, since the thumbnail service
 * can't draw tables: the first rows, with the view's filter and sort
 */
export function TablePreview({ view }: { view: ConfigureWithAiView }) {
    const preview = view.tablePreview
    if (!preview) return null
    const column = view.tableSort?.column
    return (
        <span className="viewfinder__table-preview" aria-hidden>
            {preview.rows.map((row) => (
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

/** The icon for a view's tab */
export function TabIcon({
    tab,
    className,
}: {
    tab: string
    className?: string
}) {
    return <FontAwesomeIcon className={className} icon={iconForTab(tab)} />
}

/** Eight short rays that turn slowly while the model works */
function ThinkingIcon() {
    return (
        <svg
            className="viewfinder__thinking-icon"
            viewBox="0 0 24 24"
            aria-hidden
            focusable="false"
        >
            <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18" />
        </svg>
    )
}

/** While the model works, and when it fails or finds nothing */
export function RequestStatus({
    state,
    slug,
    ask,
}: {
    state: PanelState
    slug: string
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
            {request.status === "thinking" ? (
                <p className="viewfinder__thinking" role="status">
                    <ThinkingIcon />
                    <span className="viewfinder__thinking-text">
                        {elapsed >= SLOW_AFTER_SECONDS
                            ? "Still thinking…"
                            : "Thinking"}
                    </span>
                </p>
            ) : (
                <p className="viewfinder__status" role="status">
                    {state.isBusy ? "Loading this view…" : ""}
                </p>
            )}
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
                <NoMatch
                    reason={request.interpretation}
                    searchQuery={request.searchQuery ?? request.query}
                    slug={slug}
                />
            )}
        </>
    )
}

/**
 * When this chart can't answer: why, then up to three charts on other pages
 * that might (found with the site's search), then a search link
 */
function NoMatch({
    reason,
    searchQuery,
    slug,
}: {
    reason?: string | null
    searchQuery: string
    slug: string
}) {
    const otherCharts = useOtherCharts(searchQuery, slug)
    return (
        <div className="viewfinder__message">
            <p>
                No view of this chart matches.
                {reason && ` ${reason}`}
            </p>
            {otherCharts === undefined ? (
                <div className="viewfinder__placeholders viewfinder__placeholders--short">
                    <span />
                </div>
            ) : (
                otherCharts.length > 0 && (
                    <div className="viewfinder__elsewhere">
                        <h4 className="viewfinder__elsewhere-heading">
                            Related charts
                        </h4>
                        <ul className="viewfinder__views">
                            {otherCharts.map((chart) => (
                                <li key={chart.url}>
                                    <a
                                        className="viewfinder__view viewfinder__elsewhere-link"
                                        href={chart.url}
                                    >
                                        <span className="viewfinder__view-visual">
                                            <img
                                                className="viewfinder__view-image"
                                                src={chart.thumbnailUrl}
                                                alt=""
                                                loading="lazy"
                                            />
                                        </span>
                                        <span className="viewfinder__view-text">
                                            <span className="viewfinder__view-label">
                                                {chart.title}
                                                <FontAwesomeIcon
                                                    className="viewfinder__elsewhere-arrow"
                                                    icon={faArrowRight}
                                                />
                                            </span>
                                            {chart.subtitle && (
                                                <span className="viewfinder__view-description">
                                                    {chart.subtitle}
                                                </span>
                                            )}
                                        </span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>
                )
            )}
            <a
                className="viewfinder__search-link"
                href={searchUrl(searchQuery)}
            >
                <FontAwesomeIcon icon={faMagnifyingGlass} />
                Search all our charts for “{searchQuery}”
            </a>
        </div>
    )
}

type ArrivalPhase = "revealing" | "closing" | "moving" | "settling" | "done"

/**
 * Where an answer's arrival is, from when it started; re-renders at each
 * step. Done straight away for an answer that has already arrived.
 */
function useArrivalPhase(
    arrival: PanelState["arrival"],
    entry: HistoryEntry
): ArrivalPhase {
    const started = arrival?.id === entry.id ? arrival.started : null
    const [now, setNow] = useState(Date.now)
    const times = arrivalTimes(entry.views.length)

    useEffect(() => {
        if (started === null) return
        const elapsed = Date.now() - started
        const timers = [times.close, times.move, times.draw, times.done]
            .filter((t) => t > elapsed)
            .map((t) => setTimeout(() => setNow(Date.now()), t - elapsed))
        return () => timers.forEach(clearTimeout)
    }, [started, times.close, times.move, times.draw, times.done])

    if (started === null) return "done"
    const elapsed = now - started
    return elapsed < times.close
        ? "revealing"
        : elapsed < times.move
          ? "closing"
          : elapsed < times.draw
            ? "moving"
            : elapsed < times.done
              ? "settling"
              : "done"
}

/** Space above the views for "Thinking" and then the heading */
const HEADER_HEIGHT = 20
const ICON_SIZE = 14
/** Where the icon sits in a view: level with the first line of its title */
const ICON_OFFSET = 11

/**
 * The answer's views, one under another: a title and a picture of the view,
 * with how it was picked folded away under "Selection & reasoning". They
 * arrive one after another while "Thinking" carries on; then "Thinking"
 * folds into its icon and the icon moves next to the first view's title to
 * mark it as the one on the chart. Choosing another view moves the icon.
 */
export function ViewChoices({
    store,
    entry,
    isBusy,
    arrival,
    checkTableFor,
}: {
    store: PanelStore
    entry: HistoryEntry
    isBusy: boolean
    arrival: PanelState["arrival"]
    checkTableFor: number | null
}) {
    const phase = useArrivalPhase(arrival, entry)
    const isArriving = phase !== "done"
    const rowRefs = useRef<(HTMLLIElement | null)[]>([])
    const [targetTop, setTargetTop] = useState(0)

    // Measures the chosen view so the icon can sit next to its title
    useLayoutEffect(() => {
        const measure = (): void => {
            const row = rowRefs.current[entry.active]
            if (row) setTargetTop(row.offsetTop)
        }
        measure()
        const list = rowRefs.current[0]?.parentElement
        if (!list || typeof ResizeObserver === "undefined") return
        const observer = new ResizeObserver(measure)
        observer.observe(list)
        return () => observer.disconnect()
    }, [entry.active])

    const isAtHeader = phase === "revealing" || phase === "closing"
    const isMarked = phase === "settling" || phase === "done"
    const markerTop = isAtHeader
        ? (HEADER_HEIGHT - ICON_SIZE) / 2
        : targetTop + ICON_OFFSET

    return (
        <div
            className="viewfinder__matches"
            style={
                {
                    "--viewfinder-fade": `${ARRIVAL.fadeMs}ms`,
                    "--viewfinder-close": `${ARRIVAL.closeMs}ms`,
                    "--viewfinder-move": `${ARRIVAL.moveMs}ms`,
                    "--viewfinder-settle": `${ARRIVAL.drawMs}ms`,
                } as React.CSSProperties
            }
        >
            <div className="viewfinder__matches-header">
                {isAtHeader ? (
                    <span
                        className={cx("viewfinder__thinking-text", {
                            "viewfinder__thinking-text--closing":
                                phase === "closing",
                        })}
                    >
                        Thinking
                    </span>
                ) : (
                    <span className="viewfinder__matches-heading">
                        Matched chart views
                    </span>
                )}
            </div>
            <span
                className={cx("viewfinder__marker", {
                    "viewfinder__marker--thinking": phase === "revealing",
                })}
                style={{ transform: `translateY(${markerTop}px)` }}
                aria-hidden
            >
                <ThinkingIcon />
            </span>
            <ul className="viewfinder__views">
                {entry.views.map((view, index) => (
                    <li
                        key={index}
                        ref={(el) => {
                            rowRefs.current[index] = el
                        }}
                        className={cx("viewfinder__result", {
                            "viewfinder__result--arriving": isArriving,
                            "viewfinder__result--marked":
                                isMarked && index === entry.active,
                        })}
                        style={
                            isArriving
                                ? {
                                      animationDelay: `${index * ARRIVAL.stepMs}ms`,
                                  }
                                : undefined
                        }
                    >
                        <ViewPreview
                            slug={store.slug}
                            view={view}
                            isActive={index === entry.active}
                            disabled={isBusy || isArriving}
                            onClick={() => store.selectView(index)}
                        />
                        <TableBehind
                            view={view}
                            isChosen={index === entry.active}
                            isTableShown={checkTableFor === index}
                            disabled={isBusy || isArriving}
                            onToggleTable={() => store.toggleCheckTable(index)}
                        />
                    </li>
                ))}
            </ul>
        </div>
    )
}

const PREVIEW_SIZE = { width: 600, height: 400 }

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
    const src = viewThumbnailUrl(
        GRAPHER_DYNAMIC_THUMBNAIL_URL,
        slug,
        view,
        "uncaptioned",
        PREVIEW_SIZE
    )
    const [hasFailed, setHasFailed] = useState(false)
    return (
        <button
            className="viewfinder__view"
            type="button"
            aria-pressed={isActive}
            disabled={disabled}
            onClick={onClick}
        >
            <span className="viewfinder__view-label">{view.label}</span>
            <span className="viewfinder__view-visual">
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
            </span>
        </button>
    )
}

/**
 * Under the chosen view: for a view calculated from the table (a ranking),
 * the table's first rows, with a link that opens it on the chart; for any
 * view, the model's note in small print when it has one
 */
function TableBehind({
    view,
    isChosen,
    isTableShown,
    disabled,
    onToggleTable,
}: {
    view: ConfigureWithAiView
    isChosen: boolean
    isTableShown: boolean
    disabled: boolean
    onToggleTable: () => void
}) {
    const [isOpen, setIsOpen] = useState(false)
    const check = view.checkTable
    const rows = check?.rows ?? []
    const note = view.note && (
        <p className="viewfinder__view-note">{view.note}</p>
    )
    if (!check || !rows.length || !isChosen) return note || null
    return (
        <div className="viewfinder__behind">
            {note}
            <button
                className="viewfinder__reasoning-toggle"
                type="button"
                aria-expanded={isOpen}
                onClick={() => setIsOpen(!isOpen)}
            >
                <span className="viewfinder__reasoning-label">
                    Selection based on a sorted table
                </span>
                <FontAwesomeIcon icon={isOpen ? faMinus : faPlus} />
            </button>
            {isOpen && (
                <div className="viewfinder__behind-body">
                    <div className="viewfinder__behind-scroll">
                        <table className="viewfinder__behind-table">
                            <thead>
                                <tr>
                                    <th>Country</th>
                                    <th>{check.column}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((row, index) => (
                                    <tr
                                        key={row.entity}
                                        className={cx({
                                            "viewfinder__behind-row--last-shown":
                                                index === check.n - 1 &&
                                                rows.length > check.n,
                                            "viewfinder__behind-row--not-shown":
                                                index >= check.n,
                                        })}
                                    >
                                        <td>{row.entity}</td>
                                        <td>
                                            {formatPreviewValue(
                                                row.value,
                                                check.tableSort.column
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <button
                        className="viewfinder__text-button viewfinder__behind-link"
                        type="button"
                        disabled={disabled}
                        onClick={onToggleTable}
                    >
                        <FontAwesomeIcon
                            icon={isTableShown ? faChartLine : faTable}
                        />
                        {isTableShown
                            ? "Back to the chart"
                            : "Open the full table"}
                    </button>
                </div>
            )}
        </div>
    )
}
