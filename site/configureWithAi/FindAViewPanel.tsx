import { useEffect, useState, useSyncExternalStore } from "react"
import { autorun } from "mobx"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faArrowRight,
    faArrowUp,
    faXmark,
} from "@fortawesome/free-solid-svg-icons"
import { getUserCountryInformation } from "@ourworldindata/utils"
import type {
    FindAViewPrompts,
    PanelState,
    PanelStore,
} from "./configureWithAiStore.js"
import { RequestStatus, ViewChoices } from "./ViewfinderAnswers.js"
import { MAX_QUERY_LENGTH, MODEL } from "./viewfinderModel.js"
import "./ConfigureWithAi.scss"

// Quick links written by hand for the charts the prototype was tested on.
// Other charts get theirs from the model when the panel opens.
const MAX_LINKS = 3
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
 * Grapher's side panel: the entity selector as usual, with "Find a view"
 * as a drawer along its bottom. The drawer opens over the lower part of the
 * selector, closes to a bar (forgetting what was asked), and takes the
 * panel's full height once the reader asks, to show the views.
 */
export function FindAViewPanel({
    store,
    entitySelector,
}: {
    store: PanelStore
    entitySelector: React.ReactElement | null
}) {
    const state = useSyncExternalStore(store.subscribe, store.getState)
    const readerCountry = useReaderCountry()
    const available = useAvailableEntityNames(store)
    const handWritten = HAND_WRITTEN_PROMPTS[store.slug]
    const { layout } = state

    useEffect(() => {
        if (!handWritten) void store.loadPrompts()
    }, [store, handWritten])

    const ask = (query: string): void => {
        void store.ask(query, MODEL)
    }
    const generated =
        state.prompts.status === "done" ? state.prompts.prompts : null
    const links = [
        ...(readerCountry && available.includes(readerCountry)
            ? [`Show me data for ${readerCountry}`]
            : []),
        ...((handWritten ?? generated)?.links ?? []),
    ].slice(0, MAX_LINKS)
    const current = state.history.find((e) => e.id === state.currentId)
    const isLoadingLinks =
        !handWritten &&
        (state.prompts.status === "idle" || state.prompts.status === "loading")

    return (
        <div className={cx("viewfinder", `viewfinder--${layout}`)}>
            <div
                className="viewfinder__selector"
                // Picking countries by hand puts the card out of the way
                onPointerDownCapture={() => {
                    if (layout === "card") store.close()
                }}
            >
                {entitySelector ?? (
                    <p className="viewfinder__muted viewfinder__padded">
                        Countries can't be changed on this tab.
                    </p>
                )}
            </div>

            {layout === "bar" ? (
                <button
                    className="viewfinder__bar"
                    type="button"
                    aria-expanded={false}
                    onClick={() => store.reopen()}
                    data-labs-feature="7480"
                >
                    <FindAViewIcon />
                    <span className="viewfinder__heading">Find a view</span>
                    <span className="viewfinder__round" aria-hidden>
                        <FontAwesomeIcon icon={faArrowUp} />
                    </span>
                </button>
            ) : (
                <section
                    className="viewfinder__card"
                    aria-label="Find a view"
                    data-labs-feature="7480"
                >
                    <header className="viewfinder__card-header">
                        <FindAViewIcon />
                        <h3 className="viewfinder__heading">Find a view</h3>
                        <button
                            className="viewfinder__close"
                            type="button"
                            aria-label="Close Find a view"
                            onClick={() => store.close()}
                        >
                            <FontAwesomeIcon icon={faXmark} />
                        </button>
                    </header>

                    {layout === "card" ? (
                        <QuickLinks
                            links={links}
                            isLoading={isLoadingLinks}
                            disabled={state.isBusy}
                            ask={ask}
                        />
                    ) : (
                        <Answers store={store} state={state} ask={ask} />
                    )}

                    <AskBox
                        // A new question clears the box
                        key={state.currentId ?? "start"}
                        suggestion={
                            layout === "expanded"
                                ? (current?.followUp ?? undefined)
                                : undefined
                        }
                        placeholder={
                            layout === "card"
                                ? "Describe the view of this chart you want"
                                : "Describe another view"
                        }
                        isThinking={state.request.status === "thinking"}
                        disabled={state.isBusy}
                        ask={ask}
                        stop={() => store.stop()}
                    />
                </section>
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

/** One-click requests in mixed forms */
function QuickLinks({
    links,
    isLoading,
    disabled,
    ask,
}: {
    links: string[]
    isLoading: boolean
    disabled: boolean
    ask: (query: string) => void
}) {
    return (
        <ul className="viewfinder__links">
            {links.map((link) => (
                <li key={link}>
                    <button
                        className="viewfinder__link"
                        type="button"
                        disabled={disabled}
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
    )
}

/** After a request: what was asked, then the views to choose from */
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
    const isIdle = request.status === "idle" || request.status === "stopped"
    const asked =
        request.status !== "idle" ? request.query : (current?.query ?? "")

    return (
        <div className="viewfinder__answers">
            {asked && <p className="viewfinder__asked">“{asked}”</p>}
            <RequestStatus state={state} ask={ask} />
            {current && isIdle && (
                <ViewChoices store={store} entry={current} isBusy={isBusy} />
            )}
        </div>
    )
}

/**
 * The request box: a few lines of text and a round submit button. A
 * suggested next request shows in the empty box; Tab takes it as the text.
 */
function AskBox({
    suggestion,
    placeholder,
    isThinking,
    disabled,
    ask,
    stop,
}: {
    suggestion?: string
    placeholder: string
    isThinking: boolean
    disabled: boolean
    ask: (query: string) => void
    stop: () => void
}) {
    const [text, setText] = useState("")
    const submit = (): void => {
        if (text.trim() && !isThinking) ask(text)
    }
    return (
        <form
            className={cx("viewfinder__ask", {
                "viewfinder__ask--suggesting": suggestion && !text,
            })}
            autoComplete="off"
            onSubmit={(e) => {
                e.preventDefault()
                submit()
            }}
        >
            <textarea
                className="viewfinder__ask-input"
                rows={2}
                enterKeyHint="go"
                maxLength={MAX_QUERY_LENGTH}
                placeholder={suggestion ?? placeholder}
                aria-label="Describe the view of this chart you want"
                value={text}
                readOnly={isThinking || disabled}
                // One line of text: pasted line breaks become spaces
                onChange={(e) =>
                    setText(e.target.value.replace(/\s*\n\s*/g, " "))
                }
                onKeyDown={(e) => {
                    if (e.key === "Tab" && !e.shiftKey && suggestion && !text) {
                        e.preventDefault()
                        setText(suggestion)
                        return
                    }
                    if (e.key !== "Enter") return
                    e.preventDefault()
                    submit()
                }}
            />
            {isThinking ? (
                <button
                    key="stop"
                    className="viewfinder__stop"
                    type="button"
                    onClick={stop}
                >
                    Stop
                </button>
            ) : (
                <button
                    key="find"
                    className="viewfinder__round viewfinder__submit"
                    type="submit"
                    aria-label="Find views"
                    disabled={!text.trim() || disabled}
                >
                    <FontAwesomeIcon icon={faArrowUp} />
                </button>
            )}
        </form>
    )
}
