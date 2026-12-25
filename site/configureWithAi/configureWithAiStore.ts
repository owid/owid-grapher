import { CONFIGURE_WITH_AI_API_URL } from "../../settings/clientSettings.mjs"
import {
    checkTableView,
    type ConfigureWithAiView,
} from "./configureWithAiView.js"

// State of the "Configure with AI" side panel. Grapher unmounts the panel on
// every resize between panel and modal, so the state lives here, one store
// per chart, rather than in the components.

export interface Usage {
    model: string
    inputTokens: number
    outputTokens: number
    cacheReadTokens: number
    cacheWriteTokens: number
    contextMs: number
    ms: number
    /** USD, from genai-prices on the server; null if it has no price */
    costUsd: number | null
    /** The same tokens priced on Haiku and on Sonnet, as run and as a first question */
    costUsdByModel: Record<
        string,
        { asRun: number | null; firstQuestion: number | null }
    >
}

/** What a page has to provide so the panel can read and change its chart */
export interface ChartAdapter {
    slug: string
    /** The current view as a query string: Grapher's params plus MDim choices */
    getQueryStr: () => string
    /** The table's current sort, which the query string doesn't carry */
    getTableSort: () => ConfigureWithAiView["tableSort"]
    applyView: (view: ConfigureWithAiView) => void
    /** Countries and regions the chart has data for */
    getAvailableEntityNames: () => string[]
    /** Called once a view the page had to load (an MDim combination) is shown */
    onViewLoaded?: () => void
    /** Restores the chart as it was when the panel was installed */
    restoreStart: () => void
}

/**
 * How "Find a view" sits over the entity selector: a card over its lower
 * part (as the page loads), a bar along the bottom once closed, or the full
 * height of the panel once the reader asks.
 */
export type PanelLayout = "card" | "bar" | "expanded"

/** The quick links "Find a view" opens with, written for the chart */
export interface FindAViewPrompts {
    links: string[]
}

export type PromptsState =
    | { status: "idle" | "loading" | "error" }
    | { status: "done"; prompts: FindAViewPrompts | null }

/** For an answer that needed no model call */
const NO_USAGE: Usage = {
    model: "",
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    contextMs: 0,
    ms: 0,
    costUsd: 0,
    costUsdByModel: {},
}

/** Whether the reader sent the suggestion as it was, give or take case and punctuation */
const sameRequest = (a: string, b: string): boolean => {
    const norm = (text: string): string =>
        text
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, " ")
            .trim()
    return norm(a) === norm(b)
}

const tabName = (tab: string): string =>
    tab === "map" || tab === "table"
        ? tab
        : tab === "discrete-bar"
          ? "bar chart"
          : `${tab.replace(/-/g, " ")} chart`

const listNames = (names: string[]): string =>
    names.length === 1
        ? names[0]
        : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`

/**
 * What `next` changes about `shown`, as the chart's controls would put it,
 * when it changes just one thing: the tab, or which countries. Mirrors
 * controlFor in functions/api/configure-with-ai/viewfinder.ts.
 */
export function controlBetween(
    shown: ConfigureWithAiView,
    next: ConfigureWithAiView
): string | null {
    const sameOptions = Object.entries(next.options ?? {}).every(
        ([dim, choice]) => shown.options?.[dim] === choice
    )
    if (!sameOptions) return null
    const added = next.entities.filter((e) => !shown.entities.includes(e))
    const removed = shown.entities.filter((e) => !next.entities.includes(e))
    const sameTime = (next.time ?? null) === (shown.time ?? null)
    const sameTab = next.tab === shown.tab
    if (!sameTab && sameTime && !added.length && !removed.length)
        return `Switched to the ${tabName(next.tab)}`
    if (sameTab && sameTime && added.length && !removed.length)
        return `Added ${listNames(added)}`.slice(0, 40)
    if (sameTab && sameTime && removed.length && !added.length)
        return `Removed ${listNames(removed)}`.slice(0, 40)
    return null
}

export interface HistoryEntry {
    id: number
    query: string
    interpretation: string
    views: ConfigureWithAiView[]
    /**
     * A next request the request box suggests, with the view that answers
     * it, checked on the server; picking it shows that view at once
     */
    followUp: { text: string; view: ConfigureWithAiView } | null
    /** For a direct edit of the view on the chart (e.g. "add China"): what was done, e.g. "Added China" */
    control: string | null
    active: number
    runId: string
    usage: Usage
    feedback?: "up" | "down"
}

export type Request =
    | { status: "idle" }
    | { status: "thinking"; query: string; started: number }
    | { status: "error"; query: string; message: string }
    /** The reader stopped the request; the input keeps their question */
    | { status: "stopped"; query: string }
    /** The model answered but had no view of this chart to offer */
    | {
          status: "empty"
          query: string
          interpretation: string
          /** What to search other charts for, if the model suggested it */
          searchQuery: string | null
      }

export interface PanelState {
    layout: PanelLayout
    request: Request
    /** Newest first */
    history: HistoryEntry[]
    /**
     * The entry on the chart; null when it shows the chart as opened. When
     * it's an earlier entry, the later ones wait behind "Back to the latest"
     * and a new request replaces them.
     */
    currentId: number | null
    /** The thread "New search" cleared, which can be brought back */
    cleared: HistoryEntry[] | null
    /** Set while an MDim page loads another view; history and views wait for it */
    isBusy: boolean
    prompts: PromptsState
    /** An answer whose views are still arriving; the chart waits for them */
    arrival: { id: number; started: number } | null
    /** The view, by index, whose check table is on the chart instead of the view itself */
    checkTableFor: number | null
}

const MAX_HISTORY = 10

/**
 * How a new answer arrives, in milliseconds: its views fade in one after
 * another, "Thinking" folds into its icon, the icon moves to the first view
 * and a line draws down its side. The chart changes once the line is drawn.
 */
export const ARRIVAL = {
    stepMs: 400,
    fadeMs: 450,
    closeMs: 300,
    moveMs: 500,
    drawMs: 400,
}

/** When each part of an answer's arrival starts, from its first view appearing */
export function arrivalTimes(viewCount: number): {
    close: number
    move: number
    draw: number
    done: number
} {
    const close = Math.max(0, viewCount - 1) * ARRIVAL.stepMs + ARRIVAL.fadeMs
    const move = close + ARRIVAL.closeMs
    const draw = move + ARRIVAL.moveMs
    return { close, move, draw, done: draw + ARRIVAL.drawMs }
}

/** Choosing another view moves the marker first; the chart follows */
export const SELECT_DELAY_MS = ARRIVAL.moveMs

const prefersReducedMotion = (): boolean =>
    typeof window !== "undefined" &&
    !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

const errorMessage = (error: unknown): string =>
    error === "network"
        ? "Couldn't reach the server. Check your connection."
        : error === "invalid_json"
          ? "The answer couldn't be read as a set of views."
          : error === "refused"
            ? "The model declined this request."
            : "Something went wrong."

export class PanelStore {
    private state: PanelState = {
        layout: "card",
        request: { status: "idle" },
        history: [],
        currentId: null,
        cleared: null,
        isBusy: false,
        prompts: { status: "idle" },
        arrival: null,
        checkTableFor: null,
    }
    private readonly listeners = new Set<() => void>()
    private abortController: AbortController | null = null
    /** Applies a view once its arrival, or the move to it, has played */
    private viewTimer: ReturnType<typeof setTimeout> | null = null

    private clearViewTimer(): void {
        if (this.viewTimer) clearTimeout(this.viewTimer)
        this.viewTimer = null
    }

    /** Puts the current entry's chosen view on the chart, ending any arrival */
    private applyCurrent(): void {
        this.clearViewTimer()
        if (this.state.arrival || this.state.checkTableFor !== null)
            this.update({ arrival: null, checkTableFor: null })
        const entry = this.current
        if (entry) this.adapter.applyView(entry.views[entry.active])
    }
    private nextId = 1

    constructor(private adapter: ChartAdapter) {}

    setAdapter(adapter: ChartAdapter): void {
        this.adapter = adapter
    }

    subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener)
        return () => this.listeners.delete(listener)
    }

    getState = (): PanelState => this.state

    private update(patch: Partial<PanelState>): void {
        this.state = { ...this.state, ...patch }
        for (const listener of this.listeners) listener()
    }

    get slug(): string {
        return this.adapter.slug
    }

    get current(): HistoryEntry | undefined {
        return this.state.history.find((e) => e.id === this.state.currentId)
    }

    get availableEntityNames(): string[] {
        return this.adapter.getAvailableEntityNames()
    }

    /**
     * Folds "Find a view" down to the bar. The thread is kept, so it opens
     * again as it was; the chart keeps the view it shows.
     */
    close(): void {
        if (this.state.layout === "bar") return
        // A view still arriving or being moved to goes on the chart now
        if (this.viewTimer) this.applyCurrent()
        const pending = this.abortController
        this.abortController = null
        pending?.abort()
        const { request } = this.state
        this.update({
            layout: "bar",
            // A request still running is dropped; its answer won't come
            request:
                request.status === "thinking" ? { status: "idle" } : request,
        })
    }

    /** Puts a new answer at the end of the thread and its first view on the chart */
    private addEntry(entry: HistoryEntry, { instant = false } = {}): void {
        this.clearViewTimer()
        // A direct edit or a picked suggestion goes straight on the chart,
        // like a control would
        const animate = !prefersReducedMotion() && !entry.control && !instant
        // Asking from an earlier request replaces the ones after it
        const { currentId } = this.state
        const earlier = this.state.history.filter(
            (e) => currentId !== null && e.id <= currentId
        )
        this.update({
            request: { status: "idle" },
            history: [entry, ...earlier].slice(0, MAX_HISTORY),
            cleared: null,
            currentId: entry.id,
            arrival: animate ? { id: entry.id, started: Date.now() } : null,
            checkTableFor: null,
        })
        if (animate)
            this.viewTimer = setTimeout(
                () => this.applyCurrent(),
                arrivalTimes(entry.views.length).done
            )
        else this.adapter.applyView(entry.views[0])
    }

    /** The requests up to the one on the chart, oldest first, for the model */
    private threadForModel(): {
        query: string
        view: string | null
        control: string | null
    }[] {
        const { currentId } = this.state
        if (currentId === null) return []
        return this.state.history
            .filter((e) => e.id <= currentId)
            .reverse()
            .map((e) => ({
                query: e.query,
                view: e.views[e.active]?.label ?? null,
                control: e.control,
            }))
    }

    /**
     * Starts a new thread: the requests so far are cleared (one click brings
     * them back) and the chart keeps the view it shows
     */
    newSearch(): void {
        if (this.state.isBusy) return
        if (this.viewTimer) this.applyCurrent()
        const pending = this.abortController
        this.abortController = null
        pending?.abort()
        this.update({
            request: { status: "idle" },
            history: [],
            currentId: null,
            cleared: this.state.history.length
                ? this.state.history
                : this.state.cleared,
            arrival: null,
            checkTableFor: null,
        })
    }

    /** Brings back the thread "New search" cleared, on its latest request */
    restoreCleared(): void {
        const { cleared } = this.state
        if (!cleared?.length || this.state.isBusy) return
        this.update({ history: cleared, cleared: null })
        this.goBackTo(cleared[0].id)
    }

    /** Takes back a direct edit: the chart returns to the request before it */
    undo(id: number): void {
        const index = this.state.history.findIndex((e) => e.id === id)
        if (index === -1 || this.state.isBusy) return
        const previous = this.state.history[index + 1]
        this.update({
            history: this.state.history.filter((e) => e.id !== id),
        })
        this.goBackTo(previous?.id ?? null)
    }

    /** Opens "Find a view" again as it was when it was folded down */
    reopen(): void {
        if (this.state.layout !== "bar") return
        const { history, request, cleared } = this.state
        const hasThread =
            history.length > 0 || request.status !== "idle" || !!cleared
        this.update({ layout: hasThread ? "expanded" : "card" })
    }

    setBusy(isBusy: boolean): void {
        if (isBusy === this.state.isBusy) return
        this.update({ isBusy })
        if (!isBusy) this.adapter.onViewLoaded?.()
    }

    async ask(rawQuery: string, model: string): Promise<void> {
        const query = rawQuery.trim()
        // While an MDim page loads a view, the current view isn't settled yet
        if (
            !query ||
            this.state.request.status === "thinking" ||
            this.state.isBusy
        )
            return
        // A view still arriving goes on the chart before the next request
        if (this.viewTimer) this.applyCurrent()
        // The suggested follow-up, unchanged, has its answer already when
        // it's a single edit of the view shown, such as "Add World". One
        // that could be shown in several ways is asked like any request.
        const followUp = this.current?.followUp
        const shown = this.current?.views[this.current.active]
        const control =
            followUp && shown ? controlBetween(shown, followUp.view) : null
        if (followUp && control && sameRequest(query, followUp.text)) {
            this.addEntry(
                {
                    id: this.nextId++,
                    query: followUp.text,
                    interpretation: "",
                    views: [followUp.view],
                    followUp: null,
                    control,
                    active: 0,
                    runId: this.current?.runId ?? "",
                    usage: NO_USAGE,
                },
                { instant: true }
            )
            return
        }
        const controller = new AbortController()
        this.abortController = controller
        // Asking makes room for the answers
        this.update({
            layout: "expanded",
            request: { status: "thinking", query, started: Date.now() },
        })
        try {
            const response = await fetch(CONFIGURE_WITH_AI_API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    slug: this.adapter.slug,
                    query,
                    queryStr: this.adapter.getQueryStr(),
                    tableSort: this.adapter.getTableSort(),
                    thread: this.threadForModel(),
                    model,
                }),
                signal: controller.signal,
            })
            const body = await response.json()
            // Going back in History or asking again made this answer stale
            if (this.abortController !== controller) return
            if (!response.ok) {
                this.update({
                    request: {
                        status: "error",
                        query,
                        message: errorMessage(body.error),
                    },
                })
                return
            }
            if (!body.views.length) {
                this.update({
                    request: {
                        status: "empty",
                        query,
                        interpretation: body.interpretation,
                        searchQuery: body.searchQuery ?? null,
                    },
                })
                return
            }
            const entry: HistoryEntry = {
                id: this.nextId++,
                query,
                interpretation: body.interpretation,
                views: body.views,
                followUp: body.followUp ?? null,
                control: body.control ?? null,
                active: 0,
                runId: body.runId,
                usage: body.usage,
            }
            this.addEntry(entry)
        } catch (error) {
            if (controller.signal.aborted) {
                // Stopped by the reader; going back has already moved on
                if (this.isThinking())
                    this.update({ request: { status: "stopped", query } })
            } else if (this.abortController === controller) {
                console.error(error)
                this.update({
                    request: {
                        status: "error",
                        query,
                        message: errorMessage(
                            error instanceof TypeError ? "network" : undefined
                        ),
                    },
                })
            }
        } finally {
            if (this.abortController === controller) this.abortController = null
        }
    }

    /** Asks once per chart; this also warms the prompt cache for the first question */
    async loadPrompts(): Promise<void> {
        if (this.state.prompts.status !== "idle") return
        this.update({ prompts: { status: "loading" } })
        try {
            const response = await fetch(
                `${CONFIGURE_WITH_AI_API_URL}/prompts`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        slug: this.adapter.slug,
                        queryStr: this.adapter.getQueryStr(),
                    }),
                }
            )
            if (!response.ok) throw new Error(`Status ${response.status}`)
            const body = await response.json()
            this.update({
                prompts: { status: "done", prompts: body.prompts ?? null },
            })
        } catch (error) {
            console.warn("Find a view prompts not loaded", error)
            this.update({ prompts: { status: "error" } })
        }
    }

    private isThinking(): boolean {
        return this.state.request.status === "thinking"
    }

    stop(): void {
        this.abortController?.abort()
    }

    /** Shows another of the current answer's views; it replaces the entry's view rather than adding one */
    selectView(index: number): void {
        const entry = this.current
        if (!entry || this.state.isBusy || this.state.arrival) return
        if (
            index === entry.active &&
            !this.viewTimer &&
            this.state.checkTableFor === null
        )
            return
        this.replaceEntry({ ...entry, active: index })
        this.clearViewTimer()
        if (prefersReducedMotion()) this.applyCurrent()
        else
            this.viewTimer = setTimeout(
                () => this.applyCurrent(),
                SELECT_DELAY_MS
            )
    }

    /** Shows the table that lays out how a view's ranking was done, or the view again */
    toggleCheckTable(index: number): void {
        const entry = this.current
        if (!entry || this.state.isBusy || this.state.arrival) return
        if (this.state.checkTableFor === index) {
            this.applyCurrent()
            return
        }
        const table = checkTableView(entry.views[index])
        if (!table) return
        this.clearViewTimer()
        this.replaceEntry({ ...entry, active: index })
        this.update({ checkTableFor: index })
        this.adapter.applyView(table)
    }

    /** Goes back to an earlier request, optionally to another of its views */
    showEarlier(id: number, viewIndex?: number): void {
        const entry = this.state.history.find((e) => e.id === id)
        if (!entry || this.state.isBusy) return
        if (viewIndex !== undefined && viewIndex !== entry.active)
            this.replaceEntry({ ...entry, active: viewIndex })
        this.goBackTo(id)
    }

    goBackTo(id: number | null): void {
        if (this.state.isBusy) return
        // An answer still on its way would otherwise land on top of this
        const pending = this.abortController
        this.abortController = null
        this.clearViewTimer()
        this.update({
            currentId: id,
            request: { status: "idle" },
            arrival: null,
            checkTableFor: null,
        })
        pending?.abort()
        const entry = this.current
        if (entry) this.adapter.applyView(entry.views[entry.active])
        else this.adapter.restoreStart()
    }

    sendFeedback(feedback: "up" | "down"): void {
        const entry = this.current
        if (!entry) return
        this.replaceEntry({ ...entry, feedback })
        void fetch(`${CONFIGURE_WITH_AI_API_URL}/feedback`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ runId: entry.runId, feedback }),
        }).catch((error) => console.warn("Feedback not saved", error))
    }

    private replaceEntry(entry: HistoryEntry): void {
        this.update({
            history: this.state.history.map((e) =>
                e.id === entry.id ? entry : e
            ),
        })
    }
}
