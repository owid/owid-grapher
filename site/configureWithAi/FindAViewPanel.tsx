import { useEffect, useState, useSyncExternalStore } from "react"
import { autorun } from "mobx"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faArrowLeft,
    faArrowRight,
    faChevronRight,
    faSliders,
} from "@fortawesome/free-solid-svg-icons"
import { getUserCountryInformation } from "@ourworldindata/utils"
import type {
    FindAViewPrompts,
    PanelState,
    PanelStore,
} from "./configureWithAiStore.js"
import { RequestStatus, StaffStrip, ViewChoices } from "./ViewfinderAnswers.js"
import { MAX_QUERY_LENGTH, useModel } from "./viewfinderModel.js"
import "./ConfigureWithAi.scss"

// Quick links written by hand for the charts the prototype was tested on.
// Other charts get theirs from the model when the panel opens.
const HAND_WRITTEN_PROMPTS: Record<string, FindAViewPrompts> = {
    "share-of-population-in-extreme-poverty": {
        links: [
            "Where has extreme poverty fallen fastest since 2000?",
            "Show data for countries in Africa",
            "The 10 highest rates today",
            "How does India compare with its neighbours?",
        ],
    },
    "co-emissions-per-capita": {
        links: [
            "Where have emissions per person fallen most since 1990?",
            "Show data for the largest economies",
            "The 10 highest emitters per person",
            "How does China compare with the US and the EU?",
        ],
    },
    "incomes-across-distribution-wb": {
        links: [
            "How unequal is South Africa compared to Brazil?",
            "Show data for countries in Latin America",
            "The 10 highest median incomes",
            "How have the poorest 10% fared in China?",
        ],
    },
    "life-expectancy": {
        links: [
            "Where has life expectancy risen fastest since 1950?",
            "Show data for every continent",
            "The 10 lowest life expectancies today",
            "How does Japan compare with its neighbours?",
        ],
    },
}

/**
 * The countries and regions the chart has data for. Grapher fills them in
 * once its data has loaded, which is usually after the panel first renders.
 */
function useAvailableEntityNames(store: PanelStore): string[] {
    const [names, setNames] = useState<string[]>([])
    useEffect(
        () => autorun(() => setNames(store.availableEntityNames)),
        [store]
    )
    return names
}

/** The reader's country, from their IP address */
function useReaderCountry(): string | undefined {
    const [country, setCountry] = useState<string | undefined>()
    useEffect(() => {
        let isCancelled = false
        void getUserCountryInformation().then((info) => {
            if (!isCancelled && info) setCountry(info.name)
        })
        return () => {
            isCancelled = true
        }
    }, [])
    return country
}

/**
 * Grapher's side panel: "Find a view" (quick links and a request box,
 * answered by the model) above the entity selector. The two share the
 * panel's height: using the country list collapses "Find a view", and asking
 * collapses the country list to make room for the views.
 */
export function FindAViewPanel({
    store,
    entitySelector,
}: {
    store: PanelStore
    entitySelector: React.ReactElement | null
}) {
    const state = useSyncExternalStore(store.subscribe, store.getState)
    const { isStaff, model, changeModel } = useModel()
    const readerCountry = useReaderCountry()
    const available = useAvailableEntityNames(store)
    const handWritten = HAND_WRITTEN_PROMPTS[store.slug]
    const { layout } = state
    const hasAsked = state.history.length > 0 || state.request.status !== "idle"

    useEffect(() => {
        if (!handWritten) void store.loadPrompts()
    }, [store, handWritten])

    const ask = (query: string): void => {
        void store.ask(query, model)
    }

    return (
        <div className={cx("viewfinder", `viewfinder--${layout}`)}>
            <section className="viewfinder__find" aria-label="Find a view">
                <SectionHeader
                    title="Find a view"
                    icon={<FindAViewIcon />}
                    isCollapsed={layout === "manual"}
                    onExpand={() => store.setLayout(hasAsked ? "ai" : "both")}
                    labsFeature="7480"
                />
                {layout === "both" && (
                    <QuickLinks
                        state={state}
                        handWritten={handWritten}
                        readerCountry={
                            readerCountry && available.includes(readerCountry)
                                ? readerCountry
                                : undefined
                        }
                        ask={ask}
                    />
                )}
                {layout === "ai" && (
                    <Answers store={store} state={state} ask={ask} />
                )}
            </section>

            <div className="viewfinder__break" aria-hidden />

            <section
                className="viewfinder__manual"
                aria-label="Select countries and regions manually"
            >
                <SectionHeader
                    title="Select countries and regions manually"
                    icon={<FontAwesomeIcon icon={faSliders} />}
                    isCollapsed={layout === "ai"}
                    onExpand={() => store.setLayout("manual")}
                />
                {layout !== "ai" && (
                    <div
                        className="viewfinder__selector"
                        // Using the country list gives it the panel's height
                        onPointerDownCapture={() => store.setLayout("manual")}
                        onKeyDownCapture={() => store.setLayout("manual")}
                    >
                        {entitySelector ?? (
                            <p className="viewfinder__muted viewfinder__padded">
                                Countries can't be changed on this tab.
                            </p>
                        )}
                    </div>
                )}
            </section>

            {isStaff && (
                <footer className="viewfinder__footer">
                    <StaffStrip model={model} changeModel={changeModel} />
                </footer>
            )}
        </div>
    )
}

/** Find a view's mark: a burst of short rays */
function FindAViewIcon() {
    return (
        <svg
            className="viewfinder__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.8}
            strokeLinecap="round"
            aria-hidden
        >
            <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8" />
        </svg>
    )
}

/** A section's title; collapsed, it's the button that opens the section again */
function SectionHeader({
    title,
    icon,
    isCollapsed,
    onExpand,
    labsFeature,
}: {
    title: string
    icon: React.ReactNode
    isCollapsed: boolean
    onExpand: () => void
    labsFeature?: string
}) {
    if (!isCollapsed)
        return (
            <h3 className="viewfinder__title" data-labs-feature={labsFeature}>
                {icon}
                {title}
            </h3>
        )
    return (
        <button
            className="viewfinder__title viewfinder__title--collapsed"
            type="button"
            aria-expanded={false}
            onClick={onExpand}
            data-labs-feature={labsFeature}
        >
            {icon}
            {title}
            <FontAwesomeIcon
                className="viewfinder__chevron"
                icon={faChevronRight}
            />
        </button>
    )
}

/** One-click requests in mixed forms, then a box for the reader's own */
function QuickLinks({
    state,
    handWritten,
    readerCountry,
    ask,
}: {
    state: PanelState
    handWritten: FindAViewPrompts | undefined
    readerCountry: string | undefined
    ask: (query: string) => void
}) {
    const generated =
        state.prompts.status === "done" ? state.prompts.prompts : null
    const isLoading =
        !handWritten &&
        (state.prompts.status === "idle" || state.prompts.status === "loading")
    const links = [
        ...(readerCountry ? [`${readerCountry} in context`] : []),
        ...((handWritten ?? generated)?.links ?? []),
    ]

    return (
        <div className="viewfinder__quick">
            <ul className="viewfinder__links">
                {links.map((link) => (
                    <li key={link}>
                        <button
                            className="viewfinder__link"
                            type="button"
                            disabled={state.isBusy}
                            onClick={() => ask(link)}
                        >
                            <FontAwesomeIcon
                                className="viewfinder__link-arrow"
                                icon={faArrowRight}
                            />
                            <span>{link}</span>
                        </button>
                    </li>
                ))}
                {isLoading &&
                    [0, 1, 2].map((i) => (
                        <li key={`loading-${i}`} aria-hidden>
                            <span className="viewfinder__skeleton" />
                        </li>
                    ))}
            </ul>
            <AskBar
                initial=""
                placeholder="Describe the view you want"
                isThinking={false}
                disabled={state.isBusy}
                ask={ask}
                stop={() => undefined}
            />
        </div>
    )
}

/**
 * After a request: the question (editable, to ask again), a way back to the
 * quick links, and the views to choose from.
 */
function Answers({
    store,
    state,
    ask,
}: {
    store: PanelStore
    state: PanelState
    ask: (query: string) => void
}) {
    const { request, isBusy } = state
    const current = state.history.find((e) => e.id === state.currentId)
    const isThinking = request.status === "thinking"
    const isIdle = request.status === "idle" || request.status === "stopped"
    const asked =
        request.status !== "idle" ? request.query : (current?.query ?? "")

    return (
        <div className="viewfinder__answers">
            <AskBar
                // A new question resets the field
                key={`${state.currentId}-${asked}`}
                initial={asked}
                placeholder="Describe another view"
                isThinking={isThinking}
                disabled={isBusy}
                ask={ask}
                stop={() => store.stop()}
            />
            <button
                className="viewfinder__back"
                type="button"
                onClick={() => store.setLayout("both")}
            >
                <FontAwesomeIcon icon={faArrowLeft} />
                Quick links
            </button>
            <div className="viewfinder__answers-body">
                <RequestStatus state={state} ask={ask} />
                {current && isIdle && (
                    <ViewChoices
                        store={store}
                        entry={current}
                        isBusy={isBusy}
                    />
                )}
            </div>
        </div>
    )
}

function AskBar({
    initial,
    placeholder,
    isThinking,
    disabled,
    ask,
    stop,
}: {
    initial: string
    placeholder: string
    isThinking: boolean
    disabled: boolean
    ask: (query: string) => void
    stop: () => void
}) {
    const [text, setText] = useState(initial)
    return (
        <form
            className="viewfinder__ask"
            autoComplete="off"
            onSubmit={(e) => {
                e.preventDefault()
                if (text.trim() && !isThinking) ask(text)
            }}
        >
            <input
                className="viewfinder__ask-input"
                type="text"
                enterKeyHint="go"
                maxLength={MAX_QUERY_LENGTH}
                placeholder={placeholder}
                aria-label="Describe the view you want"
                value={text}
                readOnly={isThinking || disabled}
                onChange={(e) => setText(e.target.value)}
            />
            {isThinking ? (
                <button
                    key="stop"
                    className="viewfinder__find-button"
                    type="button"
                    onClick={stop}
                >
                    Stop
                </button>
            ) : (
                <button
                    key="find"
                    className="viewfinder__find-button"
                    type="submit"
                    disabled={!text.trim() || disabled}
                >
                    Find
                </button>
            )}
        </form>
    )
}
