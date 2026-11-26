import {
    type ReactNode,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from "react"
import {
    type GrapherState,
    GuidedChartContext,
    type GuidedChartContextValue,
} from "@ourworldindata/grapher"
import { type DataPerspectivesArm } from "@ourworldindata/utils"
import { reaction, runInAction, when } from "mobx"
import { ENV } from "../../settings/clientSettings.mjs"
import { SiteAnalytics } from "../SiteAnalytics.js"
import { drawPerspectives, getVisitorSeed } from "./drawPerspectives.js"
import {
    type ArticleLinkDesign,
    armOpensOnLead,
    armShowsPanel,
    isDesktopViewport,
    type PerspectivesLayout,
    readArm,
    readArticleLinkDesign,
    readLayout,
} from "./perspectivesArm.js"
import { PerspectivesArticleLink } from "./PerspectivesArticleLink.js"
import { getPerspectiveView, type PerspectivePage } from "./perspectivePages.js"
import { type PanelItem, PerspectivesPanel } from "./PerspectivesPanel.js"
import {
    applyView,
    DEFAULT_VIEW,
    getLeadQueryStr,
    getViewKey,
    getViewKeys,
    hasChartSettings,
} from "./perspectiveViews.js"

const analytics = new SiteAnalytics()

const DEFAULT_ITEM: PanelItem = {
    id: "default",
    title: "Default view",
    view: DEFAULT_VIEW,
}

/** What this visitor gets, worked out once in the browser. */
interface Setup {
    arm: DataPerspectivesArm | undefined
    layout: PerspectivesLayout
    articleLinkDesign: ArticleLinkDesign
    /** The panel's entries in order; empty in the arms without a panel */
    items: PanelItem[]
    /** Set when the chart should open on the lead perspective */
    leadQueryStr: string | undefined
}

function buildSetup(page: PerspectivePage): Setup {
    const arm = readArm()
    const isLeadArm = armOpensOnLead(arm)

    // The entries are built whatever the screen size (the stylesheet hides
    // the panel below desktop width), so the panel works if the window is
    // widened later
    let items: PanelItem[] = []
    if (armShowsPanel(arm)) {
        const shown = drawPerspectives({
            page,
            seed: getVisitorSeed(),
            pinLead: isLeadArm,
        }).map(({ perspective, title, titleStyle }): PanelItem => ({
            id: perspective.id,
            title,
            titleStyle,
            view: getPerspectiveView(perspective),
        }))
        // The entry for what the chart opens on comes first: the lead
        // perspective in the lead arms, the default view otherwise
        items = isLeadArm
            ? [shown[0], DEFAULT_ITEM, ...shown.slice(1)]
            : [DEFAULT_ITEM, ...shown]
    }

    // The chart opens on the lead perspective on desktop only, and a link
    // that already sets up the chart (e.g. a shared view) keeps its view
    const queryStr = window.location.search
    const leadQueryStr =
        isLeadArm && isDesktopViewport() && !hasChartSettings(queryStr)
            ? getLeadQueryStr(page, queryStr)
            : undefined

    return {
        arm,
        layout: readLayout(),
        articleLinkDesign: readArticleLinkDesign(),
        items,
        leadQueryStr,
    }
}

// A visitor's setup is worked out once per page load, so it can't change
// between renders
const setups = new WeakMap<PerspectivePage, Setup>()

function getSetup(page: PerspectivePage): Setup {
    let setup = setups.get(page)
    if (!setup) {
        setup = buildSetup(page)
        setups.set(page, setup)
    }
    return setup
}

const subscribeToNothing = (): (() => void) => () => undefined

/**
 * An authoring check that needs the chart's data, so it can't be a unit
 * test: two entries with the same view (e.g. a perspective that equals the
 * chart's default) would highlight together, and one of them is pointless.
 */
function warnAboutSameViews(
    page: PerspectivePage,
    items: PanelItem[],
    viewKeys: string[]
): void {
    if (ENV === "production") return
    viewKeys.forEach((viewKey, index) => {
        const first = viewKeys.indexOf(viewKey)
        if (first !== index)
            console.warn(
                `Data perspectives: on "${page.slug}", "${items[index].id}" shows the same view as "${items[first].id}"`
            )
    })
}

/** `q` for a question title, `c` for a claim, `-` for the default view. */
function titleStyleCode(item: PanelItem): string {
    return item.titleStyle?.[0] ?? "-"
}

/**
 * Data perspectives beta: wraps a data page's chart and, depending on the
 * visitor's experiment arm, shows a panel of titled views of the chart
 * and/or opens the chart on the page's lead perspective.
 *
 * The same markup is baked for every arm. Stylesheets show the panel by the
 * arm class on <body>, so the control arm lays out exactly as a page without
 * perspectives, and nothing shifts when the page hydrates. See README.md.
 */
export function DataPerspectives({
    page,
    queryStr,
    children,
}: {
    page: PerspectivePage
    /** The query string the chart would otherwise open with */
    queryStr: string | undefined
    /** Renders the chart, given the query string to open it with */
    children: (chartQueryStr: string | undefined) => ReactNode
}) {
    const layoutRef = useRef<HTMLDivElement>(null)
    const panelRef = useRef<HTMLElement>(null)
    // The arm is only known in the browser: undefined while the baked HTML
    // hydrates, then set in a second render that React runs before paint.
    // That is before GrapherWithFallback mounts the chart, so in the lead
    // arms the chart is created with the lead view and never draws the
    // default view first.
    const setup = useSyncExternalStore(
        subscribeToNothing,
        () => getSetup(page),
        () => undefined
    )
    const [grapherState, setGrapherState] = useState<GrapherState>()
    const [viewKeys, setViewKeys] = useState<string[]>()
    const [viewKey, setViewKey] = useState<string>()
    // The last perspective the visitor chose; the default view doesn't count
    const [chosenId, setChosenId] = useState<string>()

    const guidedChartContext = useMemo(
        (): GuidedChartContextValue => ({
            registerGrapherState: (state) => {
                setGrapherState(state)
                return () =>
                    setGrapherState((current) =>
                        current === state ? undefined : current
                    )
            },
        }),
        []
    )

    const items = setup?.items
    const hasPanel = !!items?.length

    // Follow the chart's view once Grapher and its data are ready
    useEffect(() => {
        if (!grapherState || !items?.length) return
        const disposers: (() => void)[] = []
        disposers.push(
            when(
                () => grapherState.isReady,
                () => {
                    const keys = getViewKeys(
                        grapherState,
                        items.map((item) => item.view)
                    )
                    setViewKeys(keys)
                    warnAboutSameViews(page, items, keys)
                    disposers.push(
                        reaction(() => getViewKey(grapherState), setViewKey, {
                            fireImmediately: true,
                        })
                    )
                }
            )
        )
        return () => disposers.forEach((dispose) => dispose())
    }, [grapherState, items, page])

    const analyticsContext = useMemo(
        () => ({
            slug: page.slug,
            arm: setup?.arm ?? "",
            layout: setup?.layout ?? "",
        }),
        [page.slug, setup]
    )

    // Log once per page view, when the panel comes on screen: at least its
    // heading and first entry (100px), whatever the panel's height
    useEffect(() => {
        const panel = panelRef.current
        if (!panel || !items?.length) return
        const observer = new IntersectionObserver(
            (entries) => {
                if (!entries.some((entry) => entry.isIntersecting)) return
                observer.disconnect()
                analytics.logDataPerspectivesShown(
                    items
                        .map((item) => `${item.id}:${titleStyleCode(item)}`)
                        .join("|"),
                    analyticsContext
                )
            },
            { rootMargin: "-100px 0px" }
        )
        observer.observe(panel)
        return () => observer.disconnect()
    }, [items, analyticsContext])

    const select = (item: PanelItem, position: number): void => {
        if (!grapherState) return
        runInAction(() => applyView(grapherState, item.view))
        setChosenId(item === DEFAULT_ITEM ? undefined : item.id)
        analytics.logDataPerspectiveClick(
            `${item.id}:${titleStyleCode(item)}:${position}`,
            analyticsContext
        )
        // Bring the chart back if the panel was scrolled past it
        const chart = layoutRef.current?.querySelector(".GrapherWithFallback")
        if (chart && chart.getBoundingClientRect().top < 0)
            chart.scrollIntoView({ block: "start", behavior: "instant" })
    }

    // A view that matches no entry, e.g. after the reader changes the chart,
    // leaves them all unselected
    const selectedId =
        items && viewKeys && viewKey !== undefined
            ? items[viewKeys.indexOf(viewKey)]?.id
            : undefined

    const articleLinkDesign = setup?.articleLinkDesign ?? "inline"
    // A row of cards has no room below one card, so in the strip layout the
    // inline link goes where the footer link does
    const articleLinkPlace =
        articleLinkDesign === "inline" && setup?.layout === "strip"
            ? "footer"
            : articleLinkDesign
    const articleLink = chosenId !== undefined && (
        <PerspectivesArticleLink
            article={page.article}
            design={articleLinkDesign}
            onClick={() =>
                analytics.logDataPerspectiveArticleClick(
                    `${chosenId}:${articleLinkDesign}`,
                    analyticsContext
                )
            }
        />
    )

    return (
        <GuidedChartContext.Provider value={guidedChartContext}>
            <div className="data-perspectives__layout" ref={layoutRef}>
                <PerspectivesPanel
                    className="data-perspectives__panel"
                    ref={panelRef}
                    slug={page.slug}
                    items={items ?? []}
                    selectedId={selectedId}
                    isDraft={!!page.isPlaceholder}
                    onSelect={select}
                    renderBelowItem={
                        articleLinkPlace === "inline"
                            ? (item) => item.id === chosenId && articleLink
                            : undefined
                    }
                    footer={articleLinkPlace === "footer" && articleLink}
                />
                {children(setup?.leadQueryStr ?? queryStr)}
                {hasPanel && (
                    <div
                        className="data-perspectives__banner"
                        aria-live="polite"
                    >
                        {articleLinkPlace === "banner" && articleLink}
                    </div>
                )}
            </div>
        </GuidedChartContext.Provider>
    )
}
