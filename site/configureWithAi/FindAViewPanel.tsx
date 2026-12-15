import { useEffect, useId, useState, useSyncExternalStore } from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faChevronDown,
    faChevronRight,
    faSliders,
    faWandMagicSparkles,
} from "@fortawesome/free-solid-svg-icons"
import { getUserCountryInformation } from "@ourworldindata/utils"
import type {
    FindAViewPrompts,
    PanelState,
    PanelStore,
} from "./configureWithAiStore.js"
import {
    Answer,
    History,
    RequestStatus,
    StaffStrip,
    StillShows,
} from "./ViewfinderAnswers.js"
import { MAX_QUERY_LENGTH, useModel } from "./viewfinderModel.js"
import "./ConfigureWithAi.scss"

// Prompts written by hand for the charts the prototype was tested on. Other
// charts get theirs from the model when the panel opens.
const HAND_WRITTEN_PROMPTS: Record<string, FindAViewPrompts> = {
    "share-of-population-in-extreme-poverty": {
        whereLead: "Where is extreme poverty",
        whereCompletions: ["highest", "lowest", "falling fastest"],
        places: ["Sub-Saharan Africa"],
    },
    "co-emissions-per-capita": {
        whereLead: "Where are per capita CO₂ emissions",
        whereCompletions: ["highest", "lowest", "falling fastest"],
        places: ["High-income countries"],
    },
    "incomes-across-distribution-wb": {
        whereLead: "Where are incomes",
        whereCompletions: ["highest", "lowest", "growing fastest"],
        places: ["Sub-Saharan Africa"],
    },
    "life-expectancy": {
        whereLead: "Where is life expectancy",
        whereCompletions: ["highest", "lowest", "rising fastest"],
        places: ["Africa"],
    },
}

// While the model writes a chart's prompts, and if it can't
const FALLBACK_COMPLETIONS = ["highest", "lowest", "changing fastest"]

const SHOW_ME_LEAD = "Show me data for"
const MAX_PLACES = 3

/** The reader's country, from their IP address, if the chart has data for it */
function useReaderCountry(store: PanelStore): string | undefined {
    const [country, setCountry] = useState<string | undefined>()
    useEffect(() => {
        let isCancelled = false
        void getUserCountryInformation().then((info) => {
            if (isCancelled || !info) return
            if (store.availableEntityNames.includes(info.name))
                setCountry(info.name)
        })
        return () => {
            isCancelled = true
        }
    }, [store])
    return country
}

/**
 * Grapher's side panel: "Find a view" (quick prompts answered by the model)
 * above "Configure manually" (the entity selector). The two share the
 * panel's height: using the country list collapses the prompts, and asking
 * collapses the country list to make room for the answers.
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
    const readerCountry = useReaderCountry(store)
    const handWritten = HAND_WRITTEN_PROMPTS[store.slug]
    const { layout } = state
    const current = state.history.find((e) => e.id === state.currentId)
    const hasAsked = state.history.length > 0 || state.request.status !== "idle"

    useEffect(() => {
        if (!handWritten) void store.loadPrompts()
    }, [store, handWritten])

    const ask = (query: string): void => void store.ask(query, model)

    return (
        <div className={cx("viewfinder", `viewfinder--${layout}`)}>
            <section className="viewfinder__find" aria-label="Find a view">
                <SectionHeader
                    title="Find a view"
                    icon={faWandMagicSparkles}
                    isCollapsed={layout === "manual"}
                    onExpand={() => store.setLayout(hasAsked ? "ai" : "both")}
                    labsFeature="7480"
                />
                {layout === "both" && (
                    <Prompts
                        store={store}
                        state={state}
                        handWritten={handWritten}
                        readerCountry={readerCountry}
                        ask={ask}
                    />
                )}
                {layout === "ai" && (
                    <Answers store={store} state={state} ask={ask} />
                )}
            </section>

            <section
                className="viewfinder__manual"
                aria-label="Configure manually"
            >
                <SectionHeader
                    title="Configure manually"
                    icon={faSliders}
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
                            <p className="configure-with-ai__muted viewfinder__padded">
                                Countries can't be changed on this tab.
                            </p>
                        )}
                    </div>
                )}
            </section>

            <footer className="viewfinder__footer">
                <p className="configure-with-ai__disclosure">
                    Beta. Find a view sends your request to Claude, an AI
                    model.
                </p>
                {isStaff && (
                    <StaffStrip
                        current={current}
                        model={model}
                        changeModel={changeModel}
                    />
                )}
            </footer>
        </div>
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
    icon: typeof faSliders
    isCollapsed: boolean
    onExpand: () => void
    labsFeature?: string
}) {
    if (!isCollapsed)
        return (
            <h3 className="viewfinder__title" data-labs-feature={labsFeature}>
                <FontAwesomeIcon icon={icon} />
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
            <FontAwesomeIcon icon={icon} />
            {title}
            <FontAwesomeIcon
                className="viewfinder__chevron"
                icon={faChevronRight}
            />
        </button>
    )
}

function Prompts({
    store,
    state,
    handWritten,
    readerCountry,
    ask,
}: {
    store: PanelStore
    state: PanelState
    handWritten: FindAViewPrompts | undefined
    readerCountry: string | undefined
    ask: (query: string) => void
}) {
    const generated =
        state.prompts.status === "done" ? state.prompts.prompts : null
    const prompts = handWritten ?? generated
    const isLoading =
        !handWritten &&
        (state.prompts.status === "idle" || state.prompts.status === "loading")
    const available = store.availableEntityNames
    const places = [
        ...new Set(
            [readerCountry, "World", ...(prompts?.places ?? [])].filter(
                (name): name is string => !!name && available.includes(name)
            )
        ),
    ].slice(0, MAX_PLACES)
    const whereLead = prompts?.whereLead ?? "Where are the values"
    const completions = prompts?.whereCompletions ?? FALLBACK_COMPLETIONS

    return (
        <div className="viewfinder__prompts">
            <PromptRow
                label={`${SHOW_ME_LEAD}…`}
                lead={SHOW_ME_LEAD}
                chips={places.map((place) => ({
                    label: place,
                    query: `${SHOW_ME_LEAD} ${place}`,
                }))}
                placeholder="Another country or region"
                disabled={state.isBusy}
                ask={ask}
            />
            {isLoading ? (
                <div className="viewfinder__prompt" aria-hidden>
                    <span className="viewfinder__skeleton viewfinder__skeleton--label" />
                    <div className="viewfinder__chips">
                        <span className="viewfinder__skeleton" />
                        <span className="viewfinder__skeleton" />
                        <span className="viewfinder__skeleton" />
                    </div>
                </div>
            ) : (
                <PromptRow
                    label={`${whereLead}…`}
                    lead={whereLead}
                    chips={completions.map((completion) => ({
                        label: capitalize(completion),
                        query: `${whereLead} ${completion}?`,
                    }))}
                    placeholder="Something else, e.g. rising since 2000"
                    disabled={state.isBusy}
                    ask={ask}
                />
            )}
        </div>
    )
}

const capitalize = (text: string): string =>
    text.charAt(0).toUpperCase() + text.slice(1)

/**
 * One prompt: quick answers that ask right away, and a field to complete
 * the prompt in the reader's own words.
 */
function PromptRow({
    label,
    lead,
    chips,
    placeholder,
    disabled,
    ask,
}: {
    label: string
    /** What the typed words complete into a request */
    lead: string
    chips: { label: string; query: string }[]
    placeholder: string
    disabled: boolean
    ask: (query: string) => void
}) {
    const [text, setText] = useState("")
    const id = useId()
    const submit = (): void => {
        const words = text.trim()
        if (words) ask(`${lead} ${words}`)
    }
    return (
        <div className="viewfinder__prompt" role="group" aria-labelledby={id}>
            <p className="viewfinder__prompt-label" id={id}>
                {label}
            </p>
            {chips.length > 0 && (
                <div className="viewfinder__chips">
                    {chips.map((chip) => (
                        <button
                            key={chip.query}
                            className="viewfinder__chip"
                            type="button"
                            disabled={disabled}
                            onClick={() => ask(chip.query)}
                        >
                            {chip.label}
                        </button>
                    ))}
                </div>
            )}
            <form
                className="viewfinder__other"
                autoComplete="off"
                onSubmit={(e) => {
                    e.preventDefault()
                    submit()
                }}
            >
                <input
                    className="viewfinder__other-input"
                    type="text"
                    enterKeyHint="go"
                    maxLength={MAX_QUERY_LENGTH - lead.length - 1}
                    placeholder={placeholder}
                    aria-label={`${label} (your own words)`}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                />
                <button
                    className="viewfinder__find-button"
                    type="submit"
                    disabled={!text.trim() || disabled}
                >
                    Find
                </button>
            </form>
        </div>
    )
}

/**
 * After a request: the question (editable, to ask again), the answer's views
 * and History, with a way back to the quick prompts.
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
                // A new question or going back in History resets the field
                key={`${state.currentId}-${asked}`}
                initial={asked}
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
                <FontAwesomeIcon icon={faChevronDown} />
                Quick prompts
            </button>
            <div className="viewfinder__answers-body">
                <RequestStatus store={store} state={state} ask={ask} />
                {(request.status === "empty" || request.status === "error") && (
                    <StillShows slug={store.slug} entry={current} />
                )}
                {current && isIdle && (
                    <Answer store={store} entry={current} isBusy={isBusy} />
                )}
                {state.history.length > 0 && (
                    <History
                        store={store}
                        state={state}
                        afterGoingBack={() => undefined}
                    />
                )}
            </div>
        </div>
    )
}

function AskBar({
    initial,
    isThinking,
    disabled,
    ask,
    stop,
}: {
    initial: string
    isThinking: boolean
    disabled: boolean
    ask: (query: string) => void
    stop: () => void
}) {
    const [text, setText] = useState(initial)
    return (
        <form
            className="viewfinder__other viewfinder__ask"
            autoComplete="off"
            onSubmit={(e) => {
                e.preventDefault()
                if (text.trim() && !isThinking) ask(text)
            }}
        >
            <input
                className="viewfinder__other-input"
                type="text"
                enterKeyHint="go"
                maxLength={MAX_QUERY_LENGTH}
                placeholder="Describe another view"
                aria-label="Describe the view you want"
                value={text}
                readOnly={isThinking || disabled}
                onChange={(e) => setText(e.target.value)}
                onFocus={(e) => e.target.select()}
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
