/**
 * @vitest-environment happy-dom
 */
import * as React from "react"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import { runInAction } from "mobx"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { afterEach, describe, expect, it, vi } from "vitest"
import {
    ColumnTypeNames,
    DimensionProperty,
    type GrapherInterface,
} from "@ourworldindata/types"
import { GrapherEditor, type GrapherEditorProps } from "./GrapherEditor.js"
import { csvIndicatorStore, type IndicatorStore } from "./indicatorStores.js"
import type { DetailsProvider } from "./editorProviders.js"

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const config: GrapherInterface = {
    title: "Rents",
    dimensions: [{ property: DimensionProperty.y, slug: "rent_index" }],
}

function rentStore(): IndicatorStore {
    return csvIndicatorStore({
        csv: "entityName,year,rent_index\nBerlin,2015,100\nBerlin,2020,131",
        columnDefs: [
            {
                slug: "rent_index",
                type: ColumnTypeNames.Numeric,
                name: "Rent index",
            },
        ],
    })
}

const roots: Root[] = []

afterEach(async () => {
    for (const root of roots.splice(0)) await act(async () => root.unmount())
})

async function mountEditor(
    props: Partial<GrapherEditorProps>,
    { strict = false } = {}
): Promise<GrapherEditor> {
    const ref = React.createRef<GrapherEditor>()
    const root = createRoot(
        document.body.appendChild(document.createElement("div"))
    )
    roots.push(root)
    const element = (
        <QueryClientProvider client={new QueryClient()}>
            <GrapherEditor
                ref={ref}
                config={config}
                store={rentStore()}
                onSave={() => undefined}
                {...props}
            />
        </QueryClientProvider>
    )
    await act(async () =>
        root.render(
            strict ? <React.StrictMode>{element}</React.StrictMode> : element
        )
    )
    await vi.waitFor(() =>
        expect(ref.current?.editor.grapherState.title).toBe("Rents")
    )
    return ref.current!
}

async function loadData(view: GrapherEditor): Promise<void> {
    await vi.waitFor(() =>
        expect(view.editor.grapherState.inputTable.numRows).toBeGreaterThan(0)
    )
}

async function editTitle(view: GrapherEditor): Promise<void> {
    await act(async () =>
        runInAction(() => {
            view.editor.grapherState.title = "Edited"
        })
    )
}

describe("GrapherEditor callbacks", () => {
    it("reports the loaded config, and no unsaved changes until it's edited", async () => {
        const onChange = vi.fn<(config: GrapherInterface) => void>()
        const onModifiedChange = vi.fn<(isModified: boolean) => void>()
        const view = await mountEditor({ onChange, onModifiedChange })
        await loadData(view)

        expect(onChange.mock.lastCall?.[0]).toMatchObject({ title: "Rents" })
        expect(onModifiedChange).not.toHaveBeenCalled()

        await editTitle(view)
        expect(onChange.mock.lastCall?.[0]).toMatchObject({ title: "Edited" })
        expect(onModifiedChange.mock.calls).toEqual([[true]])
    })

    // The preview reads the author's time range and selection from it
    it("takes the loaded config as the author's version", async () => {
        const view = await mountEditor({})
        expect(view.editor.grapherState.legacyConfigAsAuthored).toMatchObject({
            title: "Rents",
        })
    })

    it("keeps reporting edits when rendered in StrictMode", async () => {
        const onChange = vi.fn<(config: GrapherInterface) => void>()
        const onModifiedChange = vi.fn<(isModified: boolean) => void>()
        const view = await mountEditor(
            { onChange, onModifiedChange },
            { strict: true }
        )
        await loadData(view)

        await editTitle(view)
        expect(onModifiedChange.mock.calls).toEqual([[true]])
        expect(onChange.mock.lastCall?.[0]).toMatchObject({ title: "Edited" })
    })

    it("blocks the form until the chart's data has loaded", async () => {
        const store = rentStore()
        const pendingLoads: (() => void)[] = []
        const slowStore: IndicatorStore = {
            ...store,
            loadTable: (...args) =>
                new Promise((resolve) =>
                    pendingLoads.push(() => resolve(store.loadTable(...args)))
                ),
        }
        const view = await mountEditor({ store: slowStore })
        const blocker = (): Element | null =>
            document.querySelector(".LoadingBlocker")

        await vi.waitFor(() => expect(blocker()).toBeTruthy(), {
            timeout: 3000,
        })
        await act(async () =>
            pendingLoads.forEach((finishLoad) => finishLoad())
        )
        await loadData(view)
        await vi.waitFor(() => expect(blocker()).toBeNull(), { timeout: 3000 })
    })

    it("doesn't count loading the config as an edit while its data loads", async () => {
        const onModifiedChange = vi.fn<(isModified: boolean) => void>()
        const neverLoads: IndicatorStore = {
            ...rentStore(),
            loadTable: () => new Promise(() => undefined),
        }
        const view = await mountEditor({ onModifiedChange, store: neverLoads })

        expect(view.editor.isModified).toBe(false)
        expect(onModifiedChange).not.toHaveBeenCalled()
    })

    it("ignores details that arrive after the editor was unmounted", async () => {
        let finishOldDetails: () => void = () => undefined
        const oldDetails: DetailsProvider = {
            load: () =>
                new Promise((resolve) => {
                    finishOldDetails = () =>
                        resolve({ old: { id: "old", text: "Old" } })
                }),
        }
        await mountEditor({ details: oldDetails })
        await act(async () => roots.splice(0)[0].unmount())

        const newDetails = { new: { id: "new", text: "New" } }
        await mountEditor({ details: { load: async () => newDetails } })
        await vi.waitFor(() => expect(getWindowDetails()).toEqual(newDetails))

        await act(async () => finishOldDetails())
        expect(getWindowDetails()).toEqual(newDetails)
    })
})

function getWindowDetails(): unknown {
    return (window as unknown as { details?: unknown }).details
}
