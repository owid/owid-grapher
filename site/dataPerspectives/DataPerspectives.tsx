import {
    type ReactNode,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from "react"
import { faRotateLeft } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    type GrapherState,
    GuidedChartContext,
    type GuidedChartContextValue,
} from "@ourworldindata/grapher"
import { type DataPerspectivesArm } from "@ourworldindata/utils"
import { reaction, runInAction, when } from "mobx"
import { ENV } from "../../settings/clientSettings.mjs"
import { useWindowQueryParams } from "../hooks.js"
import { SiteAnalytics } from "../SiteAnalytics.js"
import { drawPerspectives, getVisitorSeed } from "./drawPerspectives.js"
import {
    armOpensOnLead,
    armShowsPanel,
    isWideEnough,
    type NextStepDesign,
    type PerspectivesLayout,
    readArm,
    readLayout,
    readNextStepDesign,
    readPreviewParams,
} from "./perspectivesArm.js"
import { PerspectivesBetaFlag } from "./PerspectivesBetaFlag.js"
import { PerspectivesNextStep } from "./PerspectivesNextStep.js"
import {
    getPerspectiveArticle,
    getPerspectiveView,
    type PerspectivePage,
    type PerspectiveView,
} from "./perspectivePages.js"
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

// A page has one panel, so a fixed id is safe (and, unlike useId, the same
// on the server and in the browser)
const HEADING_ID = "data-perspectives-heading"

/** What this visitor gets, worked out once in the browser. */
interface Setup {
    arm: DataPerspectivesArm | undefined
    /** In the experiment, on a screen wide enough for the beta */
    isEligible: boolean
    layout: PerspectivesLayout
    nextStepDesign: NextStepDesign
    /** The panel's entries in order; empty in the arms without a panel */
    items: PanelItem[]
    /** Set when the chart should open on the lead perspective */
    leadQueryStr: string | undefined
}

function buildSetup(page: PerspectivePage): Setup {
    const arm = readArm()
    const isEligible = arm !== undefined && isWideEnough()
    const isLeadArm = armOpensOnLead(arm)

    // The entries are built whatever the screen size (the stylesheet hides
    // the panel on narrow screens), so the panel works if the window is
    // widened later
    const items = armShowsPanel(arm)
        ? drawPerspectives({
              page,
              seed: getVisitorSeed(),
              pinLead: isLeadArm,
          }).map(({ perspective, title, titleStyle }): PanelItem => ({
              id: perspective.id,
              title,
              titleStyle,
              view: getPerspectiveView(perspective),
              article: getPerspectiveArticle(page, perspective),
          }))
        : []

    // The chart opens on the lead perspective on wide screens only, and a
    // link that already sets up the chart (e.g. a shared view) keeps its view
    const queryStr = window.location.search
    const leadQueryStr =
        isLeadArm && isEligible && !hasChartSettings(queryStr)
            ? getLeadQueryStr(page, queryStr)
            : undefined

    return {
        arm,
        isEligible,
        layout: readLayout(),
        nextStepDesign: readNextStepDesign(),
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

// Eligibility is logged once per page load, however often effects re-run
const loggedEligible = new WeakSet<Setup>()

/**
 * An authoring check that needs the chart's data, so it can't be a unit
 * test: two entries with the same view would highlight together, and a
 * perspective equal to the chart's default view does nothing when chosen.
 */
function warnAboutSameViews(
    page: PerspectivePage,
    items: PanelItem[],
    viewKeys: string[],
    defaultViewKey: string
): void {
    if (ENV === "production") return
    viewKeys.forEach((viewKey, index) => {
        const id = items[index].id
        const first = viewKeys.indexOf(viewKey)
        if (first !== index)
            console.warn(
                `Data perspectives: on "${page.slug}", "${id}" shows the same view as "${items[first].id}"`
            )
        if (viewKey === defaultViewKey)
            console.warn(
                `Data perspectives: on "${page.slug}", "${id}" is the chart's default view`
            )
    })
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
    // The reader's own view: what the chart showed before they chose a
    // perspective, and what going back returns to. Starts as the default
    // view, which is also right when the chart opens on the lead.
    const [ownView, setOwnView] = useState<PerspectiveView>(DEFAULT_VIEW)
    // The last perspective the reader chose, for the next-step link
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

    // Previewing (never in production): keep the preview parameters in the
    // address bar, so the link can be copied and shared. Grapher rewrites
    // the query string with its own parameters whenever the chart changes.
    const windowQueryStr = useWindowQueryParams()
    useEffect(() => {
        const preview = readPreviewParams()
        const params = new URLSearchParams(windowQueryStr)
        let isMissing = false
        for (const [key, value] of preview) {
            if (params.get(key) === value) continue
            params.set(key, value)
            isMissing = true
        }
        if (isMissing)
            window.history.replaceState(
                null,
                "",
                `${window.location.pathname}?${params.toString()}${window.location.hash}`
            )
    }, [windowQueryStr])

    // Compare arms on the visitors who could have seen the beta: logged in
    // every arm, control included
    useEffect(() => {
        if (!setup?.isEligible || !setup.arm || loggedEligible.has(setup))
            return
        loggedEligible.add(setup)
        analytics.logDataPerspectives("eligible", setup.arm)
    }, [setup])

    // Follow the chart's view once Grapher and its data are ready
    useEffect(() => {
        if (!grapherState || !items?.length) return
        const disposers: (() => void)[] = []
        disposers.push(
            when(
                () => grapherState.isReady,
                () => {
                    const [defaultViewKey, ...keys] = getViewKeys(
                        grapherState,
                        [DEFAULT_VIEW, ...items.map((item) => item.view)]
                    )
                    setViewKeys(keys)
                    warnAboutSameViews(page, items, keys, defaultViewKey)
                    disposers.push(
                        reaction(
                            () => getViewKey(grapherState),
                            (key) => {
                                setViewKey(key)
                                // Any view that isn't a perspective is the
                                // reader's own
                                if (!keys.includes(key))
                                    setOwnView({
                                        ...grapherState.changedParams,
                                    })
                            },
                            { fireImmediately: true }
                        )
                    )
                }
            )
        )
        return () => disposers.forEach((dispose) => dispose())
    }, [grapherState, items, page])

    // Log once per page view, when the panel comes on screen: at least its
    // first entry (100px), whatever the panel's height
    useEffect(() => {
        const panel = panelRef.current
        if (!panel || !items?.length) return
        const observer = new IntersectionObserver(
            (entries) => {
                if (!entries.some((entry) => entry.isIntersecting)) return
                observer.disconnect()
                analytics.logDataPerspectives(
                    "shown",
                    items
                        .map((item) => `${item.id}:${item.titleStyle[0]}`)
                        .join("|")
                )
            },
            { rootMargin: "-100px 0px" }
        )
        observer.observe(panel)
        return () => observer.disconnect()
    }, [items])

    // A view that matches no entry, e.g. after the reader changes the chart,
    // leaves them all unselected
    const selectedId =
        items && viewKeys && viewKey !== undefined
            ? items[viewKeys.indexOf(viewKey)]?.id
            : undefined

    const goBack = (how: "toggle" | "button"): void => {
        if (!grapherState || selectedId === undefined) return
        runInAction(() => applyView(grapherState, ownView))
        setChosenId(undefined)
        analytics.logDataPerspectives("undo", `${selectedId}:${how}`)
    }

    const select = (item: PanelItem, position: number): void => {
        if (!grapherState) return
        // Pressing the chosen entry again undoes it
        if (item.id === selectedId) return goBack("toggle")
        runInAction(() => applyView(grapherState, item.view))
        setChosenId(item.id)
        analytics.logDataPerspectives(
            "click",
            `${item.id}:${item.titleStyle[0]}:${position}`
        )
        // Bring the chart back if the panel was scrolled past it
        const chart = layoutRef.current?.querySelector(".GrapherWithFallback")
        if (chart && chart.getBoundingClientRect().top < 0)
            chart.scrollIntoView({ block: "start", behavior: "instant" })
    }

    const nextStepDesign = setup?.nextStepDesign ?? "in-dp"
    // A row of cards has no room below one card, so in the strip layout the
    // link goes below the row
    const nextStepPlace =
        nextStepDesign === "in-dp" && setup?.layout === "strip"
            ? "below-list"
            : nextStepDesign
    const chosenItem = items?.find((item) => item.id === chosenId)
    const logNextStepClick = (): void =>
        analytics.logDataPerspectives(
            "article_click",
            `${chosenId ?? "-"}:${nextStepDesign}`
        )
    // After a perspective is chosen, the link to its article
    const chosenNextStep = chosenItem && (
        <PerspectivesNextStep
            article={chosenItem.article}
            design={nextStepDesign}
            onClick={logNextStepClick}
        />
    )

    const ownViewIsDefault = Object.keys(ownView).length === 0

    return (
        <GuidedChartContext.Provider value={guidedChartContext}>
            <div className="data-perspectives__layout" ref={layoutRef}>
                <div className="data-perspectives__header">
                    <h2 className="data-perspectives__heading" id={HEADING_ID}>
                        Interesting views of this chart
                    </h2>
                    <PerspectivesBetaFlag />
                </div>
                <PerspectivesPanel
                    className="data-perspectives__panel"
                    ref={panelRef}
                    slug={page.slug}
                    items={items ?? []}
                    selectedId={selectedId}
                    labelledBy={HEADING_ID}
                    onSelect={select}
                    renderBelowItem={
                        nextStepPlace === "in-dp"
                            ? (item) => item.id === chosenId && chosenNextStep
                            : undefined
                    }
                    footer={
                        <>
                            {selectedId !== undefined && (
                                <button
                                    type="button"
                                    className="perspectives-panel__back"
                                    onClick={() => goBack("button")}
                                >
                                    <FontAwesomeIcon icon={faRotateLeft} />
                                    {ownViewIsDefault
                                        ? "Back to the default view"
                                        : "Back to your previous view"}
                                </button>
                            )}
                            {nextStepPlace === "below-list" && chosenNextStep}
                            {nextStepPlace === "static" && hasPanel && (
                                <PerspectivesNextStep
                                    article={page.article}
                                    design={nextStepDesign}
                                    onClick={logNextStepClick}
                                />
                            )}
                        </>
                    }
                />
                {children(setup?.leadQueryStr ?? queryStr)}
                <div className="data-perspectives__next" aria-live="polite">
                    {nextStepPlace === "below-chart" && chosenNextStep}
                </div>
            </div>
        </GuidedChartContext.Provider>
    )
}
