import { useEffect, useRef, useState } from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faPen, faWandMagicSparkles } from "@fortawesome/free-solid-svg-icons"
import {
    ChartLabelMode,
    DataPageChartView,
    GrapherVariant,
} from "@ourworldindata/utils"
import {
    GRAPHER_THUMBNAIL_HEIGHT,
    GRAPHER_THUMBNAIL_WIDTH,
    serializeImageRequest,
} from "@ourworldindata/grapher"
import { GRAPHER_DYNAMIC_THUMBNAIL_URL } from "../settings/clientSettings.mjs"
import {
    type ChartViewGoDeeperLink,
    type ChartViewsLayout,
    getChartViewsLayoutBase,
    hasChartViewsModes,
    isPerspectivesLayout,
    openChartViewsLayout,
    parseChartViewsLayout,
    useOpenPageForLayout,
} from "./dataPageChartViewsState.js"

/** Prototype-only control to switch between the designs */
export function ChartViewsLayoutSwitcher({
    layout,
}: {
    layout: ChartViewsLayout
}) {
    useOpenPageForLayout(true)

    return (
        <div className="data-page-layout-switcher">
            <label className="data-page-layout-switcher__label">
                <span className="data-page-layout-switcher__eyebrow">
                    Prototype
                </span>
                <select
                    className="data-page-layout-switcher__select"
                    value={layout}
                    onChange={(e) =>
                        openChartViewsLayout(
                            parseChartViewsLayout(`?layout=${e.target.value}`)
                        )
                    }
                >
                    {/* The older population density designs stay reachable
                        with ?layout=1 and ?layout=2 */}
                    <option value="perspectives">V1 – Chart views</option>
                    <option value="perspectivesTabs">
                        V2 – Chart views and Edit chart tabs
                    </option>
                    <option value="perspectivesToggle">
                        V3 – Switch with a button
                    </option>
                </select>
            </label>
        </div>
    )
}

function ThinXmarkIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 16 16"
            width="16"
            height="16"
            aria-hidden="true"
        >
            <path
                d="M3 3l10 10M13 3L3 13"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
            />
        </svg>
    )
}

// Same simplified, labelled thumbnail that search results use. The small
// thumbnails in layout 2 get a larger font so labels stay legible.
function makeThumbnailParams(layout: ChartViewsLayout): URLSearchParams {
    return serializeImageRequest({
        variant: GrapherVariant.Thumbnail,
        labelMode: ChartLabelMode.All,
        size:
            layout === "integrated"
                ? { kind: "explicit", fontSize: 20 }
                : { kind: "explicit" },
        includeDetails: false,
    })
}

function ChartViewThumbnail({
    view,
    parentSlug,
    layout,
}: {
    view: DataPageChartView
    parentSlug: string
    layout: ChartViewsLayout
}) {
    // Narrative charts that exist in production have a thumbnail by uuid.
    // Ones that only exist locally fall back to rendering the parent chart
    // with the narrative chart's query params.
    const imageParams = makeThumbnailParams(layout)
    const byUuidSrc = `${GRAPHER_DYNAMIC_THUMBNAIL_URL}/by-uuid/${view.chartConfigId}.png?${imageParams}`
    const parentParams = new URLSearchParams({
        ...view.queryParamsForParentChart,
        ...Object.fromEntries(imageParams),
    })
    const parentSrc = `${GRAPHER_DYNAMIC_THUMBNAIL_URL}/${parentSlug}.png?${parentParams}`
    const [hasByUuidFailed, setHasByUuidFailed] = useState(false)
    const [isLoaded, setIsLoaded] = useState(false)
    const imgRef = useRef<HTMLImageElement>(null)
    const src = hasByUuidFailed ? parentSrc : byUuidSrc

    // The server-rendered image may have loaded or failed before hydration
    // attached the handlers
    useEffect(() => {
        const img = imgRef.current
        if (!img?.complete) return
        if (img.naturalWidth === 0) setHasByUuidFailed(true)
        else setIsLoaded(true)
    }, [])

    return (
        <img
            ref={imgRef}
            className={cx("data-page-chart-views__thumbnail", {
                "data-page-chart-views__thumbnail--loaded": isLoaded,
            })}
            src={src}
            alt=""
            width={GRAPHER_THUMBNAIL_WIDTH}
            height={GRAPHER_THUMBNAIL_HEIGHT}
            loading="lazy"
            onLoad={() => setIsLoaded(true)}
            onError={() => setHasByUuidFailed(true)}
        />
    )
}

/**
 * When the list is a row that scrolls sideways (small screens), scroll the
 * active item into view, only as far as needed and only the row, not the page
 */
function useScrollActiveItemIntoRow(
    listRef: React.RefObject<HTMLUListElement | null>,
    activeViewName: string | undefined
): void {
    useEffect(() => {
        const row = listRef.current
        if (!row || !activeViewName) return
        if (row.scrollWidth <= row.clientWidth) return
        const active = row.querySelector<HTMLElement>(
            ".data-page-chart-views__item--active"
        )
        if (!active) return
        const rowRect = row.getBoundingClientRect()
        const activeRect = active.getBoundingClientRect()
        const start = activeRect.left - rowRect.left + row.scrollLeft
        const end = start + activeRect.width
        const left =
            start < row.scrollLeft
                ? start
                : end > row.scrollLeft + row.clientWidth
                  ? end - row.clientWidth
                  : null
        if (left === null) return
        const reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)"
        ).matches
        row.scrollTo({ left, behavior: reducedMotion ? "auto" : "smooth" })
    }, [listRef, activeViewName])
}

export function DataPageChartViews({
    views,
    parentSlug,
    activeViewName,
    onSelect,
    onClose,
    activeGoDeeper,
    layout,
    isEditing = false,
    onEditingChange,
}: {
    views: DataPageChartView[]
    parentSlug: string
    activeViewName?: string
    onSelect: (name: string | undefined) => void
    /** Close the open view and go back to the interactive chart */
    onClose: () => void
    /** Shown under the active view on larger screens */
    activeGoDeeper?: ChartViewGoDeeperLink
    layout: ChartViewsLayout
    /** Tabs layout: whether the "Edit chart" tab is selected */
    isEditing?: boolean
    onEditingChange?: (isEditing: boolean) => void
}) {
    const hasTabs = layout === "perspectivesTabs"
    const hasToggle = layout === "perspectivesToggle"
    // Versions 2 and 3 switch between the interactive chart and the views
    const hasModes = hasChartViewsModes(layout)
    const listRef = useRef<HTMLUListElement>(null)
    useScrollActiveItemIntoRow(listRef, activeViewName)

    return (
        <aside
            className={cx(
                "data-page-chart-views",
                `data-page-chart-views--${getChartViewsLayoutBase(layout)}`,
                `data-page-chart-views--${layout}`,
                {
                    "data-page-chart-views--perspectives":
                        isPerspectivesLayout(layout),
                    "data-page-chart-views--editing": hasModes && isEditing,
                }
            )}
        >
            {hasTabs && (
                <div className="data-page-chart-views__tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={isEditing}
                        className={cx("data-page-chart-views__tab", {
                            "data-page-chart-views__tab--active": isEditing,
                        })}
                        onClick={() => onEditingChange?.(true)}
                    >
                        Edit chart
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={!isEditing}
                        className={cx("data-page-chart-views__tab", {
                            "data-page-chart-views__tab--active": !isEditing,
                        })}
                        onClick={() => onEditingChange?.(false)}
                    >
                        Chart views{" "}
                        <span className="data-page-chart-views__tab-count">
                            {views.length}
                        </span>
                    </button>
                </div>
            )}
            <h2 className="data-page-chart-views__heading">
                {hasToggle ? "Learn about this data" : "Try these chart views"}
            </h2>
            <ul ref={listRef} className="data-page-chart-views__list">
                {views.map((view) => {
                    const isActive = view.name === activeViewName
                    return (
                        <li key={view.name}>
                            <button
                                type="button"
                                className={cx("data-page-chart-views__item", {
                                    "data-page-chart-views__item--active":
                                        isActive,
                                })}
                                aria-pressed={isActive}
                                aria-label={
                                    isActive && !hasModes
                                        ? `Close view: ${view.title}`
                                        : undefined
                                }
                                // Version 2: the selected view does nothing
                                // when clicked; the tabs and close button
                                // lead away from it
                                onClick={() => {
                                    if (!isActive) onSelect(view.name)
                                    else if (!hasModes) onClose()
                                }}
                            >
                                <span className="data-page-chart-views__thumbnail-wrapper">
                                    <ChartViewThumbnail
                                        view={view}
                                        parentSlug={parentSlug}
                                        layout={layout}
                                    />
                                    {isActive && (
                                        <span className="data-page-chart-views__close">
                                            <ThinXmarkIcon className="data-page-chart-views__close-icon" />
                                            Close view
                                        </span>
                                    )}
                                </span>
                                <span className="data-page-chart-views__body">
                                    <span className="data-page-chart-views__title">
                                        {view.title}
                                    </span>
                                </span>
                            </button>
                            {isActive && activeGoDeeper && (
                                <p className="data-page-chart-views__go-deeper">
                                    →{" "}
                                    <strong className="data-page-chart-views__go-deeper-label">
                                        Go deeper:
                                    </strong>{" "}
                                    <a
                                        className="data-page-chart-views__go-deeper-link"
                                        href={activeGoDeeper.url}
                                    >
                                        {activeGoDeeper.title}
                                    </a>
                                </p>
                            )}
                        </li>
                    )
                })}
            </ul>
            {hasToggle && (
                <button
                    type="button"
                    className="data-page-chart-views__mode-switch"
                    onClick={() => onEditingChange?.(!isEditing)}
                >
                    <FontAwesomeIcon
                        icon={isEditing ? faWandMagicSparkles : faPen}
                        className="data-page-chart-views__mode-switch-icon"
                    />
                    {isEditing ? "Chart views" : "Explore the data"}
                </button>
            )}
        </aside>
    )
}

function ChevronIcon({ direction }: { direction: "left" | "right" }) {
    return (
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path
                d={direction === "left" ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
            />
        </svg>
    )
}

/**
 * Small screens: previous/next arrows over an open view's chart, like an
 * Instagram carousel. There's no arrow before the first view or after the
 * last.
 */
export function ChartViewCarouselArrows({
    views,
    activeViewName,
    onSelect,
}: {
    views: DataPageChartView[]
    activeViewName: string
    onSelect: (name: string) => void
}) {
    const index = views.findIndex((view) => view.name === activeViewName)
    if (index === -1) return null
    const previous = views[index - 1]
    const next = views[index + 1]
    return (
        <div className="data-page-chart-view-arrows">
            {previous && (
                <button
                    type="button"
                    className="data-page-chart-view-arrows__button data-page-chart-view-arrows__button--previous"
                    aria-label={`Previous chart view: ${previous.title}`}
                    onClick={() => onSelect(previous.name)}
                >
                    <ChevronIcon direction="left" />
                </button>
            )}
            {next && (
                <button
                    type="button"
                    className="data-page-chart-view-arrows__button data-page-chart-view-arrows__button--next"
                    aria-label={`Next chart view: ${next.title}`}
                    onClick={() => onSelect(next.name)}
                >
                    <ChevronIcon direction="right" />
                </button>
            )}
        </div>
    )
}

export function DataPageChartViewHeader({
    view,
    eyebrow,
    onBack,
    onEdit,
    showChartViewsInEyebrow = true,
}: {
    view: DataPageChartView
    eyebrow: string
    /** Start the eyebrow with "Chart views ·" */
    showChartViewsInEyebrow?: boolean
    /** Back to the page's interactive chart, as the reader left it */
    onBack: () => void
    /** Open the interactive chart, set up as this view */
    onEdit: () => void
}) {
    return (
        <header className="data-page-chart-view-header">
            <button
                type="button"
                className="data-page-chart-view-header__back"
                aria-label="Back to the chart"
                title="Back to the chart"
                onClick={onBack}
            >
                <ThinXmarkIcon />
            </button>
            <div className="data-page-chart-view-header__text">
                <div className="data-page-chart-view-header__eyebrow">
                    {showChartViewsInEyebrow && "Chart views · "}
                    {eyebrow}
                </div>
                <h2 className="data-page-chart-view-header__title">
                    {view.title}
                </h2>
                <div className="data-page-chart-view-header__subtitle-row">
                    {view.subtitle && (
                        <p className="data-page-chart-view-header__subtitle">
                            {view.subtitle}
                        </p>
                    )}
                    <button
                        type="button"
                        className="data-page-chart-view-header__edit"
                        onClick={onEdit}
                    >
                        <FontAwesomeIcon
                            icon={faPen}
                            className="data-page-chart-view-header__edit-icon"
                        />
                        Edit view
                    </button>
                </div>
            </div>
        </header>
    )
}
