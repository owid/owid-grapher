import { describe, it, expect, vi, beforeEach } from "vitest"
import { PanelStore, type ChartAdapter } from "./configureWithAiStore.js"

vi.mock(import("../../settings/clientSettings.mjs"), () => ({
    CONFIGURE_WITH_AI_API_URL: "/api/configure-with-ai",
}))

const view = (label: string) => ({
    label,
    note: null,
    tab: "line",
    entities: [],
    time: null,
    mapRegion: null,
    tableSort: null,
    tableFilter: null,
    closestMatch: false,
    facts: null,
})

/** Answers each request with the given views and control */
function answer(views: string[], control: string | null = null): void {
    vi.mocked(fetch).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
            interpretation: "",
            views: views.map(view),
            followUp: null,
            control,
            runId: "run",
            usage: {},
        }),
    } as Response)
}

describe(PanelStore, () => {
    let adapter: ChartAdapter
    let store: PanelStore
    const queries = (): string[] => store.getState().history.map((e) => e.query)

    beforeEach(() => {
        vi.stubGlobal("fetch", vi.fn())
        // Answers go on the chart at once, without the arrival animation
        vi.stubGlobal("matchMedia", () => ({ matches: true }))
        adapter = {
            slug: "chart",
            getQueryStr: () => "",
            getTableSort: () => null,
            applyView: vi.fn(),
            getAvailableEntityNames: () => [],
            restoreStart: vi.fn(),
        }
        store = new PanelStore(adapter)
    })

    it("replaces the later requests when the reader asks from an earlier one", async () => {
        answer(["Largest falls"])
        await store.ask("fallen fastest", "model")
        answer(["Largest falls in Asia"])
        await store.ask("only Asia", "model")
        answer(["Largest falls in Africa"])
        await store.ask("only Africa", "model")

        const first = store.getState().history[2]
        store.showEarlier(first.id)
        answer(["Highest rates"])
        await store.ask("highest rates", "model")

        expect(queries()).toEqual(["highest rates", "fallen fastest"])
    })

    it("takes back a direct edit, returning the chart to the request before it", async () => {
        answer(["Largest falls in Asia"])
        await store.ask("only Asia", "model")
        answer(["Largest falls in Asia, plus China"], "Added China")
        await store.ask("add China", "model")
        expect(store.current?.control).toBe("Added China")

        store.undo(store.current!.id)

        expect(queries()).toEqual(["only Asia"])
        expect(adapter.applyView).toHaveBeenLastCalledWith(
            expect.objectContaining({ label: "Largest falls in Asia" })
        )
    })

    it("clears the thread on a new search, and brings it back on request", async () => {
        answer(["Largest falls"])
        await store.ask("fallen fastest", "model")

        store.newSearch()
        expect(queries()).toEqual([])

        store.restoreCleared()
        expect(queries()).toEqual(["fallen fastest"])
        expect(store.current?.query).toBe("fallen fastest")
    })
})

describe("folding the panel down", () => {
    it("keeps the thread, and opens again as it was", async () => {
        vi.stubGlobal("fetch", vi.fn())
        vi.stubGlobal("matchMedia", () => ({ matches: true }))
        const store = new PanelStore({
            slug: "chart",
            getQueryStr: () => "",
            getTableSort: () => null,
            applyView: vi.fn(),
            getAvailableEntityNames: () => [],
            restoreStart: vi.fn(),
        })
        answer(["Largest falls"])
        await store.ask("fallen fastest", "model")

        store.close()
        store.reopen()

        expect(store.getState().layout).toBe("expanded")
        expect(store.current?.query).toBe("fallen fastest")
    })

    it("sends the requests so far with a follow-up", async () => {
        vi.stubGlobal("fetch", vi.fn())
        vi.stubGlobal("matchMedia", () => ({ matches: true }))
        const store = new PanelStore({
            slug: "chart",
            getQueryStr: () => "",
            getTableSort: () => null,
            applyView: vi.fn(),
            getAvailableEntityNames: () => [],
            restoreStart: vi.fn(),
        })
        answer(["Largest falls"])
        await store.ask("fallen fastest", "model")
        answer(["Largest falls, plus China"], "Added China")
        await store.ask("add China", "model")

        const body = JSON.parse(String(vi.mocked(fetch).mock.calls[1][1]?.body))
        expect(body.thread).toEqual([
            { query: "fallen fastest", view: "Largest falls", control: null },
        ])
    })
})

describe("the suggested follow-up", () => {
    it("shows an edit of the view at once, as a control, without asking the model again", async () => {
        vi.stubGlobal("fetch", vi.fn())
        vi.stubGlobal("matchMedia", () => ({ matches: true }))
        const applyView = vi.fn()
        const store = new PanelStore({
            slug: "chart",
            getQueryStr: () => "",
            getTableSort: () => null,
            applyView,
            getAvailableEntityNames: () => [],
            restoreStart: vi.fn(),
        })
        vi.mocked(fetch).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                interpretation: "",
                views: [view("Largest falls")],
                followUp: {
                    text: "Show it as a map",
                    view: { ...view("Largest falls"), tab: "map" },
                },
                control: null,
                runId: "run",
                usage: {},
            }),
        } as Response)
        await store.ask("fallen fastest", "model")

        await store.ask("show it as a map", "model")

        expect(fetch).toHaveBeenCalledOnce()
        expect(store.current?.query).toBe("Show it as a map")
        expect(store.current?.control).toBe("Switched to the map")
        expect(applyView).toHaveBeenLastCalledWith(
            expect.objectContaining({ tab: "map" })
        )
    })

    it("asks the model when it could be shown in more than one way", async () => {
        vi.stubGlobal("fetch", vi.fn())
        vi.stubGlobal("matchMedia", () => ({ matches: true }))
        const store = new PanelStore({
            slug: "chart",
            getQueryStr: () => "",
            getTableSort: () => null,
            applyView: vi.fn(),
            getAvailableEntityNames: () => [],
            restoreStart: vi.fn(),
        })
        vi.mocked(fetch).mockResolvedValueOnce({
            ok: true,
            json: async () => ({
                interpretation: "",
                views: [view("Kenya")],
                followUp: {
                    text: "Compare with the poorest countries",
                    view: view("10 poorest countries"),
                },
                control: null,
                runId: "run",
                usage: {},
            }),
        } as Response)
        await store.ask("kenya", "model")
        answer(["10 poorest countries", "Poorest in Africa"])

        await store.ask("Compare with the poorest countries", "model")

        expect(fetch).toHaveBeenCalledTimes(2)
        expect(store.current?.views.map((v) => v.label)).toEqual([
            "10 poorest countries",
            "Poorest in Africa",
        ])
    })
})
