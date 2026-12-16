import { useEffect, useState } from "react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faChartColumn,
    faEyeSlash,
    faMagnifyingGlass,
    faChartLine,
    faEarthAmericas,
    faTable,
    type IconDefinition,
} from "@fortawesome/free-solid-svg-icons"
import { MODELS, type ModelId } from "./viewfinderModel.js"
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

const iconForTab = (tab: string): IconDefinition =>
    tab === "table"
        ? faTable
        : tab === "map"
          ? faEarthAmericas
          : BAR_TABS.includes(tab)
            ? faChartColumn
            : faChartLine

/** Staff only: the model to ask */
export function StaffStrip({
    model,
    changeModel,
}: {
    model: ModelId
    changeModel: (id: ModelId) => void
}) {
    return (
        <div className="configure-with-ai__staff">
            <div className="configure-with-ai__staff-row">
                <span
                    className="configure-with-ai__staff-label"
                    title="Only visible to OWID staff"
                >
                    <FontAwesomeIcon
                        icon={faEyeSlash}
                        aria-label="Only visible to OWID staff"
                    />
                    Model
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
 * The answer's views as large previews, each with a line saying what it
 * shows. The one on the chart is marked quietly; any other is one click away.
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
    const src = viewThumbnailUrl(
        GRAPHER_DYNAMIC_THUMBNAIL_URL,
        slug,
        view,
        "uncaptioned"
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
            {src && !hasFailed ? (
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
            <span className="viewfinder__view-label">{view.label}</span>
            {isActive && (
                <span className="viewfinder__view-meta">
                    Showing
                    {view.closestMatch && " · closest match"}
                    {(view.facts || view.note) && (
                        <span className="viewfinder__view-note">
                            {" "}
                            ·{" "}
                            {[view.facts, view.note].filter(Boolean).join(". ")}
                        </span>
                    )}
                </span>
            )}
        </button>
    )
}
