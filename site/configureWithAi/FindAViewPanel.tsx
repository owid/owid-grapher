import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faArrowUp,
    faChevronDown,
    faChevronUp,
    faXmark,
} from "@fortawesome/free-solid-svg-icons"
import type {
    FindAViewPrompts,
    PanelState,
    PanelStore,
} from "./configureWithAiStore.js"
import { RequestStatus, ViewChoices } from "./ViewfinderAnswers.js"
import { MAX_QUERY_LENGTH, MODEL } from "./viewfinderModel.js"
import "./ConfigureWithAi.scss"

// Example requests written by hand for the charts the prototype was tested
// on; the first is the box's suggestion. Other charts get theirs from the
// model when the panel opens.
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
 * Grapher's side panel: the entity selector as usual, with "Find a view"
 * as a drawer along its bottom, styled like the selector itself. The drawer
 * opens over the lower part of the selector, closes to a bar (forgetting
 * what was asked), and takes the panel's full height once the reader asks,
 * to show the views.
 */
export function FindAViewPanel({
    store,
    entitySelector,
}: {
    store: PanelStore
    entitySelector: React.ReactElement | null
}) {
    const state = useSyncExternalStore(store.subscribe, store.getState)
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
    const example = (handWritten ?? generated)?.links[0]
    const current = state.history.find((e) => e.id === state.currentId)
    // Before asking, an example request for this chart; after, a follow-up
    const suggestion =
        layout === "expanded" ? (current?.followUp ?? undefined) : example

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
                    <span className="viewfinder__heading">Find a view</span>
                    <span className="viewfinder__chevron" aria-hidden>
                        <FontAwesomeIcon icon={faChevronUp} />
                    </span>
                </button>
            ) : (
                <section
                    className="viewfinder__card"
                    aria-label="Find a view"
                    data-labs-feature="7480"
                >
                    <header className="viewfinder__card-header">
                        <h3 className="viewfinder__heading">Find a view</h3>
                        <button
                            className="viewfinder__close"
                            type="button"
                            aria-label={
                                layout === "card"
                                    ? "Collapse Find a view"
                                    : "Close Find a view"
                            }
                            onClick={() => store.close()}
                        >
                            <FontAwesomeIcon
                                icon={
                                    layout === "card" ? faChevronDown : faXmark
                                }
                            />
                        </button>
                    </header>

                    {layout === "card" ? (
                        <p className="viewfinder__intro">
                            Describe the view of this chart you want. We’ll
                            match it with the closest available in this chart.
                        </p>
                    ) : (
                        <Answers store={store} state={state} ask={ask} />
                    )}

                    <AskBox
                        // A new question clears the box
                        key={state.currentId ?? "start"}
                        suggestion={suggestion}
                        placeholder="Describe another view"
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
 * The request box: a line of text that grows as needed, and a round submit
 * button. A suggested request shows in the empty box; Tab takes it as the
 * text, and the button sends it as it is.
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
    const inputRef = useRef<HTMLTextAreaElement>(null)
    const query = text.trim() || suggestion || ""
    const submit = (): void => {
        if (query && !isThinking) ask(query)
    }

    // Grow with the text, or with the suggestion while the box is empty
    useEffect(() => {
        const input = inputRef.current
        if (!input) return
        const measured = text || suggestion || ""
        // A placeholder doesn't count towards scrollHeight, so measure it as text
        input.value = measured
        input.style.height = "auto"
        input.style.height = `${input.scrollHeight}px`
        input.value = text
    }, [text, suggestion])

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
                ref={inputRef}
                className="viewfinder__ask-input"
                rows={1}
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
                    // Enter sends only what was typed; Tab takes the suggestion
                    if (text.trim() && !isThinking) ask(text)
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
                    disabled={!query || disabled}
                >
                    <FontAwesomeIcon icon={faArrowUp} />
                </button>
            )}
        </form>
    )
}
