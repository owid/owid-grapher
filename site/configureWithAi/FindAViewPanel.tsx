import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faArrowUp,
    faCheck,
    faChevronDown,
    faChevronUp,
    faClockRotateLeft,
    faRotateLeft,
} from "@fortawesome/free-solid-svg-icons"
import type {
    FindAViewPrompts,
    HistoryEntry,
    PanelState,
    PanelStore,
} from "./configureWithAiStore.js"
import Tippy from "@tippyjs/react"
import {
    RequestStatus,
    TablePreview,
    TabIcon,
    ViewChoices,
} from "./ViewfinderAnswers.js"
import { ChartPreview } from "../gdocs/components/ChartPreview.js"
import { GRAPHER_DYNAMIC_THUMBNAIL_URL } from "../../settings/clientSettings.mjs"
import {
    viewThumbnailUrl,
    type ConfigureWithAiView,
} from "./configureWithAiView.js"
import { MAX_QUERY_LENGTH, MODEL } from "./viewfinderModel.js"
import "./ConfigureWithAi.scss"

// Example requests written by hand for the charts the prototype was tested
// on; the box types the first three in turn. Other charts get theirs from the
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
    "global-health": {
        links: [
            "Where has child mortality fallen fastest since 2000?",
            "Malaria deaths across Africa",
            "Compare vaccination rates in India and Nigeria",
            "The 10 highest maternal mortality rates",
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
    const examples = (handWritten ?? generated)?.links.slice(0, 3) ?? []
    const current = state.history.find((e) => e.id === state.currentId)
    // Before asking, example requests for this chart; after, a follow-up
    const suggestions =
        layout === "expanded"
            ? current?.followUp
                ? [current.followUp.text]
                : []
            : examples

    return (
        <div
            className={cx("viewfinder", `viewfinder--${layout}`, {
                "viewfinder--no-selector": !entitySelector,
            })}
        >
            <div
                className="viewfinder__selector"
                // Picking countries by hand puts the card out of the way
                onPointerDownCapture={() => {
                    if (layout === "card") store.close()
                }}
            >
                {entitySelector}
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
                        {layout === "expanded" &&
                            (state.history.length > 0 ||
                                state.request.status !== "idle") && (
                                <button
                                    className="viewfinder__new-search"
                                    type="button"
                                    disabled={state.isBusy}
                                    onClick={() => store.newSearch()}
                                >
                                    <FontAwesomeIcon icon={faRotateLeft} />
                                    New search
                                </button>
                            )}
                        <button
                            className="viewfinder__close"
                            type="button"
                            aria-label="Collapse Find a view"
                            onClick={() => store.close()}
                        >
                            <FontAwesomeIcon icon={faChevronDown} />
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

                    {layout === "expanded" && (
                        <BackToLatest store={store} state={state} />
                    )}

                    <AskBox
                        // A new question clears the box
                        key={state.currentId ?? "start"}
                        suggestions={suggestions}
                        placeholder={
                            layout !== "expanded"
                                ? "Describe a view…"
                                : current
                                  ? "Change this view, or describe another"
                                  : "Describe a view"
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

/**
 * After a request: the thread of requests, oldest first, with the latest
 * just above the request box. The one on the chart shows its views (or, for
 * a direct edit, what was done); earlier ones fold to their titles, and
 * clicking one goes back to it.
 */
const GLIDE_MS = 450

/**
 * Scrolls smoothly to a position, the same in every browser: eased in and
 * out, and stopped if the reader scrolls in the meantime
 */
function glideTo(scroller: HTMLElement, top: number): void {
    const from = scroller.scrollTop
    const started = performance.now()
    let stopped = false
    const stop = (): void => {
        stopped = true
    }
    scroller.addEventListener("wheel", stop, { once: true, passive: true })
    scroller.addEventListener("touchstart", stop, { once: true, passive: true })
    const step = (now: number): void => {
        if (stopped) return
        const t = Math.min(1, (now - started) / GLIDE_MS)
        const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
        scroller.scrollTop = from + (top - from) * eased
        if (t < 1) requestAnimationFrame(step)
        else {
            scroller.removeEventListener("wheel", stop)
            scroller.removeEventListener("touchstart", stop)
        }
    }
    requestAnimationFrame(step)
}

function Answers({
    store,
    state,
    ask,
}: {
    store: PanelStore
    state: PanelState
    ask: (query: string) => void
}) {
    const { request, isBusy, history, currentId } = state
    const isPending = request.status !== "idle"
    const thread = [...history].reverse()
    // Requests after the one on the chart wait behind "Back to the latest"
    const currentIndex = thread.findIndex((e) => e.id === currentId)
    const shown = thread.slice(0, currentIndex + 1)
    const scrollRef = useRef<HTMLDivElement>(null)
    const focusRef = useRef<HTMLDivElement>(null)

    // The latest turn is always at least as tall as the panel, so its request
    // can sit at the top with the earlier ones above it, and its answer fills
    // in below without moving anything
    const hasThread = shown.length > 0 || isPending
    useLayoutEffect(() => {
        // The scroller is only there once there's a thread
        const scroller = scrollRef.current
        if (!scroller || !hasThread) return
        const measure = (): void =>
            scroller.style.setProperty(
                "--viewfinder-viewport",
                `${scroller.clientHeight}px`
            )
        measure()
        const observer = new ResizeObserver(measure)
        observer.observe(scroller)
        return () => observer.disconnect()
    }, [hasThread])

    // A new request glides up to the top. Its answer then replaces it in the
    // same place, so nothing scrolls when the answer arrives; going back to
    // an earlier request glides to that one.
    const focusKey = isPending
        ? `pending-${request.status}`
        : `entry-${currentId}`
    useLayoutEffect(() => {
        const scroller = scrollRef.current
        const target = focusRef.current
        // Only when what's in focus changes, not on every render
        if (!scroller || !target || scroller.dataset.focus === focusKey) return
        const isFirst = scroller.dataset.focus === undefined
        scroller.dataset.focus = focusKey
        const top = Math.max(0, target.offsetTop - 8)
        if (Math.abs(scroller.scrollTop - top) < 2) return
        if (
            isFirst ||
            window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        )
            scroller.scrollTop = top
        else glideTo(scroller, top)
    }, [focusKey])

    if (!shown.length && !isPending)
        return (
            <div className="viewfinder__answers">
                <div className="viewfinder__thread">
                    <p className="viewfinder__intro">
                        Describe the view of this chart you want. We’ll match it
                        with the closest available in this chart.
                    </p>
                    {state.cleared?.length ? (
                        <button
                            className="viewfinder__earlier"
                            type="button"
                            onClick={() => store.restoreCleared()}
                        >
                            <FontAwesomeIcon icon={faClockRotateLeft} />
                            <span>
                                Earlier:{" "}
                                {state.cleared[state.cleared.length - 1].query}
                            </span>
                        </button>
                    ) : null}
                </div>
            </div>
        )

    return (
        <div className="viewfinder__answers" ref={scrollRef}>
            <div className="viewfinder__thread">
                {shown.map((entry) => {
                    // While a request is pending, every earlier one is folded
                    const isCurrent = entry.id === currentId && !isPending
                    return (
                        <div
                            key={entry.id}
                            className={cx("viewfinder__turn", {
                                "viewfinder__turn--latest": isCurrent,
                            })}
                            ref={isCurrent ? focusRef : undefined}
                        >
                            {isCurrent ? (
                                <p className="viewfinder__asked">
                                    {entry.query}
                                </p>
                            ) : (
                                <button
                                    className="viewfinder__asked viewfinder__asked--earlier"
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => store.showEarlier(entry.id)}
                                >
                                    {entry.query}
                                </button>
                            )}
                            {isCurrent ? (
                                entry.control ? (
                                    <ControlDone
                                        slug={store.slug}
                                        entry={entry}
                                        disabled={isBusy}
                                        onUndo={() => store.undo(entry.id)}
                                    />
                                ) : (
                                    <ViewChoices
                                        store={store}
                                        entry={entry}
                                        isBusy={isBusy}
                                        arrival={state.arrival}
                                        checkTableFor={state.checkTableFor}
                                    />
                                )
                            ) : (
                                <EarlierTurn
                                    slug={store.slug}
                                    entry={entry}
                                    disabled={isBusy}
                                    onPick={(index) =>
                                        store.showEarlier(entry.id, index)
                                    }
                                    onShow={() => store.showEarlier(entry.id)}
                                />
                            )}
                        </div>
                    )
                })}
                {isPending ? (
                    <div
                        className="viewfinder__turn viewfinder__turn--latest"
                        ref={focusRef}
                    >
                        <p className="viewfinder__asked">{request.query}</p>
                        <RequestStatus
                            state={state}
                            slug={store.slug}
                            ask={ask}
                        />
                    </div>
                ) : (
                    <RequestStatus state={state} slug={store.slug} ask={ask} />
                )}
            </div>
        </div>
    )
}

/** A direct edit of the view, done like a control: what was done, and Undo */
/**
 * A view in the thread: a tiny thumbnail and its title, with a preview of
 * the view on hover, as chart links in articles have
 */
function ViewLink({
    slug,
    view,
    children,
    className,
    disabled,
    onClick,
}: {
    slug: string
    view: ConfigureWithAiView | undefined
    children: React.ReactNode
    className: string
    disabled?: boolean
    /** Without it the view is the one on the chart, so it only previews */
    onClick?: () => void
}) {
    const src =
        view && viewThumbnailUrl(GRAPHER_DYNAMIC_THUMBNAIL_URL, slug, view)
    const [hasFailed, setHasFailed] = useState(false)
    const thumb =
        view && src && !hasFailed ? (
            <img
                className="viewfinder__thumb"
                src={src}
                alt=""
                loading="lazy"
                onError={() => setHasFailed(true)}
            />
        ) : view ? (
            <TabIcon
                className="viewfinder__thumb viewfinder__thumb--icon"
                tab={view.tab}
            />
        ) : null
    // The whole chart, title and footer included, as in articles
    const full =
        view &&
        viewThumbnailUrl(GRAPHER_DYNAMIC_THUMBNAIL_URL, slug, view, "full")
    const preview = !view ? null : full ? (
        <div className="viewfinder__hover-preview">
            <ChartPreview
                chartSlug={slug}
                queryString={full.slice(full.indexOf("?"))}
            />
        </div>
    ) : view.tablePreview ? (
        <div className="viewfinder__hover-preview viewfinder__hover-preview--table">
            <TablePreview view={view} />
        </div>
    ) : null
    const inner = onClick ? (
        <button
            className={className}
            type="button"
            disabled={disabled}
            onClick={onClick}
        >
            {thumb}
            <span className="viewfinder__link-text">{children}</span>
        </button>
    ) : (
        <span className={className}>
            {thumb}
            <span className="viewfinder__link-text">{children}</span>
        </span>
    )
    if (!preview) return inner
    return (
        <Tippy
            content={preview}
            // Quicker than in articles: here the reader hovers to compare views
            delay={[60, 0]}
            duration={[120, 80]}
            placement="left"
            maxWidth={512}
            theme="light"
            arrow={false}
            touch={false}
        >
            {inner}
        </Tippy>
    )
}

function ControlDone({
    slug,
    entry,
    disabled,
    onUndo,
}: {
    slug: string
    entry: HistoryEntry
    disabled: boolean
    onUndo: () => void
}) {
    return (
        <p className="viewfinder__done" role="status">
            <FontAwesomeIcon className="viewfinder__done-icon" icon={faCheck} />
            <ViewLink
                slug={slug}
                view={entry.views[entry.active]}
                className="viewfinder__done-text"
            >
                {entry.control}
            </ViewLink>
            <button
                className="viewfinder__done-undo"
                type="button"
                disabled={disabled}
                onClick={onUndo}
            >
                Undo
            </button>
        </p>
    )
}

/** An earlier request, folded: its views' titles, which go back to them */
function EarlierTurn({
    slug,
    entry,
    disabled,
    onPick,
    onShow,
}: {
    slug: string
    entry: HistoryEntry
    disabled: boolean
    onPick: (index: number) => void
    onShow: () => void
}) {
    if (entry.control)
        return (
            <p className="viewfinder__done viewfinder__done--earlier">
                <FontAwesomeIcon
                    className="viewfinder__done-icon"
                    icon={faCheck}
                />
                <ViewLink
                    slug={slug}
                    view={entry.views[entry.active]}
                    className="viewfinder__earlier-view"
                    disabled={disabled}
                    onClick={onShow}
                >
                    {entry.control}
                </ViewLink>
            </p>
        )
    return (
        <ul className="viewfinder__earlier-views">
            {entry.views.map((view, index) => (
                <li key={index}>
                    <ViewLink
                        slug={slug}
                        view={view}
                        className={cx("viewfinder__earlier-view", {
                            "viewfinder__earlier-view--chosen":
                                index === entry.active,
                        })}
                        disabled={disabled}
                        onClick={() => onPick(index)}
                    >
                        {view.label}
                    </ViewLink>
                </li>
            ))}
        </ul>
    )
}

/**
 * When the chart shows an earlier request: says that asking from here
 * replaces the requests after it, and offers the way back to them
 */
function BackToLatest({
    store,
    state,
}: {
    store: PanelStore
    state: PanelState
}) {
    const latest = state.history[0]
    if (
        !latest ||
        state.currentId === latest.id ||
        state.request.status !== "idle"
    )
        return null
    const later = state.history.filter(
        (e) => state.currentId === null || e.id > state.currentId
    ).length
    return (
        <p className="viewfinder__back">
            <span>
                Asking from here replaces the{" "}
                {later === 1 ? "later request" : `${later} later requests`}.
            </span>
            <button
                className="viewfinder__back-button"
                type="button"
                disabled={state.isBusy}
                onClick={() => store.goBackTo(latest.id)}
            >
                Back to the latest
            </button>
        </p>
    )
}

type TypingPhase = "waiting" | "typing" | "holding" | "deleting"

// Before the first example the box shows its placeholder for a while
const START_MS = 4000
const TYPE_MS = 8
const DELETE_MS = 3
const HOLD_MS = 12000
const GAP_MS = 500

/**
 * After a few seconds, types the suggestions into the empty box one after
 * another, as if someone were typing them, holds each for a good while, then
 * clears it almost at once to make way for the next. When not running (the
 * reader is in the box, or prefers less motion, or there is only a follow-up
 * to suggest) the current suggestion shows in full.
 */
function useTypedSuggestion(
    suggestions: string[],
    isRunning: boolean
): { suggestion?: string; typed: string; phase: TypingPhase } {
    const [index, setIndex] = useState(0)
    const [length, setLength] = useState(0)
    const [phase, setPhase] = useState<TypingPhase>("waiting")
    const count = suggestions.length
    const suggestion = count ? suggestions[index % count] : undefined
    const full = suggestion?.length ?? 0

    useEffect(() => {
        if (!isRunning || !full) return
        const next = (ms: number, step: () => void): (() => void) => {
            const timer = setTimeout(step, ms)
            return () => clearTimeout(timer)
        }
        if (phase === "waiting") return next(START_MS, () => setPhase("typing"))
        if (phase === "typing")
            return length < full
                ? next(TYPE_MS + Math.random() * 10, () =>
                      setLength(length + 1)
                  )
                : next(0, () => setPhase("holding"))
        if (phase === "holding")
            return count > 1
                ? next(HOLD_MS, () => setPhase("deleting"))
                : undefined
        return length > 0
            ? next(DELETE_MS, () => setLength(length - 1))
            : next(GAP_MS, () => {
                  setIndex((index + 1) % count)
                  setPhase("typing")
              })
    }, [isRunning, full, count, phase, length, index])

    // While waiting, the box shows its placeholder and nothing is suggested
    if (isRunning && phase === "waiting")
        return { suggestion: undefined, typed: "", phase }
    return {
        suggestion,
        typed: isRunning
            ? (suggestion ?? "").slice(0, length)
            : (suggestion ?? ""),
        phase: isRunning ? phase : "holding",
    }
}

const prefersReducedMotion = (): boolean =>
    typeof window !== "undefined" &&
    !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/**
 * The request box: a line of text that grows as needed, and a round submit
 * button. Suggested requests type themselves into the empty box, with a
 * cursor; Tab takes the current one as the text, and the button sends it as
 * it is.
 */
function AskBox({
    suggestions,
    placeholder,
    isThinking,
    disabled,
    ask,
    stop,
}: {
    suggestions: string[]
    placeholder: string
    isThinking: boolean
    disabled: boolean
    ask: (query: string) => void
    stop: () => void
}) {
    const [text, setText] = useState("")
    const [isFocused, setIsFocused] = useState(false)
    const [isReducedMotion] = useState(prefersReducedMotion)
    const inputRef = useRef<HTMLTextAreaElement>(null)
    // Only examples type themselves: a follow-up shows in full at once
    const isTyping =
        suggestions.length > 1 &&
        !text &&
        !isFocused &&
        !disabled &&
        !isReducedMotion
    const { suggestion, typed, phase } = useTypedSuggestion(
        suggestions,
        isTyping
    )
    const query = text.trim() || suggestion || ""
    const submit = (): void => {
        if (query && !isThinking) ask(query)
    }

    // Grow with the text or, while the box is empty, with the longest
    // suggestion, so the box doesn't jump as they're typed
    const longest = suggestions.reduce(
        (a, b) => (b.length > a.length ? b : a),
        ""
    )
    useEffect(() => {
        const input = inputRef.current
        if (!input) return
        // A placeholder doesn't count towards scrollHeight, so measure it as text
        input.value = text || longest
        input.style.height = "auto"
        input.style.height = `${input.scrollHeight}px`
        input.value = text
    }, [text, longest])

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
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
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
            {suggestion && !text && (
                <span className="viewfinder__ask-ghost" aria-hidden>
                    {typed}
                    {isTyping && (
                        <span
                            className={cx("viewfinder__ask-caret", {
                                "viewfinder__ask-caret--blinking":
                                    phase === "holding",
                            })}
                        />
                    )}
                </span>
            )}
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
                    className={cx("viewfinder__round viewfinder__submit", {
                        // Grey until the reader has typed something
                        "viewfinder__submit--empty": !text.trim(),
                    })}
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
