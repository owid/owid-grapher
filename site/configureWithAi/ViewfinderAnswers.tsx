import { useEffect, useState } from "react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faChartColumn,
    faEyeSlash,
    faMagnifyingGlass,
    faChartLine,
    faEarthAmericas,
    faRotateLeft,
    faTable,
    faThumbsDown,
    faThumbsUp,
    type IconDefinition,
} from "@fortawesome/free-solid-svg-icons"
import cx from "clsx"
import { DEFAULT_MODEL, MODELS, type ModelId } from "./viewfinderModel.js"
import { GRAPHER_DYNAMIC_THUMBNAIL_URL } from "../../settings/clientSettings.mjs"
import {
    viewThumbnailUrl,
    type ConfigureWithAiView,
} from "./configureWithAiView.js"
import type {
    HistoryEntry,
    PanelState,
    PanelStore,
    Usage,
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

const iconForTab = (tab: string): IconDefinition =>
    tab === "table"
        ? faTable
        : tab === "map"
          ? faEarthAmericas
          : BAR_TABS.includes(tab)
            ? faChartColumn
            : faChartLine

const modelLabel = (model: string): string =>
    MODELS.find((m) => model.startsWith(m.id))?.label ?? model

const formatCost = (usd: number): string =>
    usd >= 1
        ? `$${usd.toFixed(2)}`
        : usd >= 0.01
          ? `$${usd.toFixed(3)}`
          : `$${usd.toFixed(4)}`

/**
 * This answer's cost, and what it would cost as the first question on its
 * chart (cache written, not read), which is how most readers would arrive.
 * Budget with the first-question figure; Sonnet also tends to write more.
 */
/**
 * One line for the staff strip: time, this answer's cost as the first
 * question on its chart (how most readers would arrive, so the figure to
 * budget with) and the same tokens on the other model. The full breakdown
 * goes in the tooltip.
 */
function usageSummary(usage: Usage): { line: string; details: string } {
    const model =
        MODELS.find((m) => usage.model.startsWith(m.id))?.id ?? DEFAULT_MODEL
    const other =
        model === "claude-haiku-5-5" ? "claude-sonnet-5-5" : "claude-haiku-5-5"
    const costs = usage.costUsdByModel?.[model]
    const seconds = `${(usage.ms / 1000).toFixed(1)} s`
    // The other model's cost for the same tokens is in the tooltip
    const parts = [seconds]
    if (typeof costs?.firstQuestion === "number")
        parts.push(formatCost(costs.firstQuestion))
    const tokensIn =
        usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
    const details = [
        `${modelLabel(usage.model)}, ${seconds}`,
        `${tokensIn.toLocaleString()} tokens in (${usage.cacheReadTokens.toLocaleString()} cached), ${usage.outputTokens.toLocaleString()} out`,
        ...[model, other].map((id) => {
            const c = usage.costUsdByModel?.[id]
            if (
                typeof c?.asRun !== "number" ||
                typeof c.firstQuestion !== "number"
            )
                return ""
            return `${modelLabel(id)}: ${formatCost(c.asRun)} as run, ${formatCost(c.firstQuestion)} as the first question on a chart (${formatCost(c.firstQuestion * 1000)} per 1,000)`
        }),
    ]
        .filter(Boolean)
        .join("\n")
    return { line: parts.join(" · "), details }
}

/** Staff only: the answer's time and cost, and the model picker */
export function StaffStrip({
    current,
    model,
    changeModel,
}: {
    current: HistoryEntry | undefined
    model: ModelId
    changeModel: (id: ModelId) => void
}) {
    return (
        <div className="configure-with-ai__staff">
            <div className="configure-with-ai__staff-row">
                <span
                    className="configure-with-ai__staff-label"
                    title={
                        current
                            ? usageSummary(current.usage).details
                            : "Only visible to OWID staff"
                    }
                >
                    <FontAwesomeIcon
                        icon={faEyeSlash}
                        aria-label="Only visible to OWID staff"
                    />
                    {current
                        ? usageSummary(current.usage).line
                        : "Only visible to OWID staff"}
                </span>
                <label className="configure-with-ai__model">
                    <span className="sr-only">Model</span>
                    <select
                        value={model}
                        onChange={(e) => changeModel(e.target.value as ModelId)}
                    >
                        {MODELS.map((m) => (
                            <option key={m.id} value={m.id}>
                                {m.label}
                            </option>
                        ))}
                    </select>
                </label>
            </div>
        </div>
    )
}

export function RequestStatus({
    store,
    state,
    ask,
}: {
    store: PanelStore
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
            <p className="configure-with-ai__status" role="status">
                {request.status === "thinking"
                    ? elapsed >= SLOW_AFTER_SECONDS
                        ? "Taking longer than usual…"
                        : `Finding views for “${request.query}”…`
                    : state.isBusy
                      ? "Loading this view…"
                      : store.current && (
                            <span className="sr-only">
                                Showing{" "}
                                {
                                    store.current.views[store.current.active]
                                        .label
                                }
                            </span>
                        )}
            </p>
            {request.status === "thinking" && (
                <div className="configure-with-ai__placeholders" aria-hidden>
                    <span />
                    <span />
                    <span />
                </div>
            )}
            {request.status === "error" && (
                <div className="configure-with-ai__message configure-with-ai__message--error">
                    <p>{request.message} The chart hasn't changed.</p>
                    <button
                        className="configure-with-ai__link-button"
                        type="button"
                        onClick={() => ask(request.query)}
                    >
                        Try again
                    </button>
                </div>
            )}
            {request.status === "empty" && (
                <div className="configure-with-ai__message">
                    <strong>No view of this chart matches</strong>
                    {request.interpretation && <p>{request.interpretation}</p>}
                    <a
                        className="configure-with-ai__search-link"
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

export function Answer({
    store,
    entry,
    isBusy,
}: {
    store: PanelStore
    entry: HistoryEntry
    isBusy: boolean
}) {
    const view = entry.views[entry.active]
    const others = entry.views
        .map((v, i) => ({ view: v, index: i }))
        .filter(({ index }) => index !== entry.active)
    return (
        <div className="configure-with-ai__answer">
            <div className="configure-with-ai__applied">
                <span className="configure-with-ai__now">
                    {isBusy ? "Loading…" : "Now showing"}
                </span>
                <span className="configure-with-ai__view-label">
                    {view.label}
                </span>
                {view.closestMatch && (
                    <span className="configure-with-ai__closest">
                        Closest match
                    </span>
                )}
                {view.facts && (
                    <span className="configure-with-ai__facts">
                        {view.facts}
                    </span>
                )}
                {view.note && (
                    <span className="configure-with-ai__note">{view.note}</span>
                )}
            </div>
            {others.length > 0 && (
                <div className="configure-with-ai__others">
                    <p className="configure-with-ai__section-title">
                        Other views
                    </p>
                    <ul className="configure-with-ai__strip">
                        {others.map(({ view: other, index }) => (
                            <li key={index}>
                                <OtherView
                                    slug={store.slug}
                                    view={other}
                                    disabled={isBusy}
                                    onClick={() => store.selectView(index)}
                                />
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <div className="configure-with-ai__feedback">
                <span>
                    {entry.feedback
                        ? "Thanks for the feedback"
                        : "Was this useful?"}
                </span>
                <button
                    className="configure-with-ai__thumb"
                    type="button"
                    aria-pressed={entry.feedback === "up"}
                    aria-label="Useful"
                    onClick={() => store.sendFeedback("up")}
                >
                    <FontAwesomeIcon icon={faThumbsUp} />
                </button>
                <button
                    className="configure-with-ai__thumb"
                    type="button"
                    aria-pressed={entry.feedback === "down"}
                    aria-label="Not useful"
                    onClick={() => store.sendFeedback("down")}
                >
                    <FontAwesomeIcon icon={faThumbsDown} />
                </button>
            </div>
        </div>
    )
}

/** What's on the chart after an answer that changed nothing */
export function StillShows({
    slug,
    entry,
}: {
    slug: string
    entry: HistoryEntry | undefined
}) {
    const view = entry?.views[entry.active]
    const src = view
        ? viewThumbnailUrl(GRAPHER_DYNAMIC_THUMBNAIL_URL, slug, view)
        : null
    return (
        <div className="configure-with-ai__still">
            {src ? (
                <img
                    className="configure-with-ai__still-image"
                    src={src}
                    alt=""
                    loading="lazy"
                />
            ) : (
                <span className="configure-with-ai__other-icon" aria-hidden>
                    <FontAwesomeIcon
                        icon={view ? iconForTab(view.tab) : faRotateLeft}
                    />
                </span>
            )}
            <span className="configure-with-ai__still-text">
                <span>The chart still shows</span>
                <span>{view?.label ?? "The chart as you opened it"}</span>
            </span>
        </div>
    )
}

function OtherView({
    slug,
    view,
    disabled,
    onClick,
}: {
    slug: string
    view: ConfigureWithAiView
    disabled: boolean
    onClick: () => void
}) {
    const src = viewThumbnailUrl(GRAPHER_DYNAMIC_THUMBNAIL_URL, slug, view)
    const [hasFailed, setHasFailed] = useState(false)
    return (
        <button
            className="configure-with-ai__other"
            type="button"
            disabled={disabled}
            onClick={onClick}
        >
            {src && !hasFailed ? (
                <img
                    className="configure-with-ai__other-image"
                    src={src}
                    alt=""
                    loading="lazy"
                    onError={() => setHasFailed(true)}
                />
            ) : (
                <span className="configure-with-ai__other-icon" aria-hidden>
                    <FontAwesomeIcon icon={iconForTab(view.tab)} />
                </span>
            )}
            <span className="configure-with-ai__other-label">
                {view.label}
                {view.closestMatch && (
                    <span className="configure-with-ai__closest">
                        Closest match
                    </span>
                )}
            </span>
        </button>
    )
}

export function History({
    store,
    state,
    afterGoingBack,
}: {
    store: PanelStore
    state: PanelState
    afterGoingBack: () => void
}) {
    const rows: {
        id: number | null
        icon: IconDefinition
        label: string
        detail: string
    }[] = [
        ...state.history.map((entry) => {
            const view = entry.views[entry.active]
            return {
                id: entry.id,
                icon: iconForTab(view.tab),
                label: view.label,
                detail: `“${entry.query}”`,
            }
        }),
        {
            id: null,
            icon: faRotateLeft,
            label: "The chart as you opened it",
            detail: "Before AI mode",
        },
    ]
    return (
        <div className="configure-with-ai__history">
            <p className="configure-with-ai__section-title">History</p>
            <ol>
                {rows.map((row) => {
                    const isCurrent = row.id === state.currentId
                    return (
                        <li key={row.id ?? "start"}>
                            <button
                                className={cx(
                                    "configure-with-ai__history-row",
                                    {
                                        "configure-with-ai__history-row--current":
                                            isCurrent,
                                    }
                                )}
                                type="button"
                                aria-current={isCurrent}
                                disabled={isCurrent || state.isBusy}
                                onClick={() => {
                                    store.goBackTo(row.id)
                                    afterGoingBack()
                                }}
                            >
                                <span
                                    className="configure-with-ai__history-icon"
                                    aria-hidden
                                >
                                    <FontAwesomeIcon icon={row.icon} />
                                </span>
                                <span className="configure-with-ai__history-text">
                                    <span>{row.label}</span>
                                    <span>
                                        {isCurrent ? "Now showing" : row.detail}
                                    </span>
                                </span>
                                {!isCurrent && (
                                    <span className="configure-with-ai__history-go">
                                        Go back
                                    </span>
                                )}
                            </button>
                        </li>
                    )
                })}
            </ol>
        </div>
    )
}
