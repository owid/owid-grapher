/**
 * @vitest-environment happy-dom
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from "@testing-library/react"
import { Bounds } from "@ourworldindata/utils"
import {
    ColumnTypeNames,
    DimensionProperty,
    type OwidColumnDef,
} from "@ourworldindata/types"
import { Grapher } from "./core/Grapher.js"
import { GrapherState } from "./core/GrapherState.js"
import { type GrapherRasterizeFn } from "./captionedChart/rasterizeSvg.js"
import { GrapherLoader } from "./grapherApi.js"

/**
 * How a chart loaded through GrapherLoader behaves for an external host, as a
 * reader of the rendered chart experiences it. Every request 404s, as it would
 * on a host page that serves none of OWID's chart endpoints.
 */

const csv = `entityName,year,life_expectancy
France,2000,79.2
France,2020,82.2
Japan,2000,81.1
Japan,2020,84.6`

const columnDefs: OwidColumnDef[] = [
    {
        slug: "life_expectancy",
        type: ColumnTypeNames.Numeric,
        name: "Life expectancy",
        unit: "years",
    },
]

const hostPageUrl = "https://example.com/charts/life-expectancy"

const neverFinishingRasterize: GrapherRasterizeFn = () =>
    new Promise(() => undefined)

const failingRasterize: GrapherRasterizeFn = () =>
    Promise.reject(new Error("canvas unavailable"))

function loadChart({
    chartPageUrl,
    enableServerSideDownloads,
    rasterize = neverFinishingRasterize,
}: {
    chartPageUrl?: string
    enableServerSideDownloads?: boolean
    rasterize?: GrapherRasterizeFn
} = {}): GrapherState {
    const { grapherState } = GrapherLoader.fromCsv({
        config: {
            title: "Life expectancy",
            slug: "life-expectancy",
            dimensions: [
                { property: DimensionProperty.y, slug: "life_expectancy" },
            ],
            selectedEntityNames: ["France", "Japan"],
            chartPageUrl,
            ...(enableServerSideDownloads !== undefined && {
                enableServerSideDownloads,
            }),
        },
        csv,
        columnDefs,
    })
    grapherState.externalBounds = new Bounds(0, 0, 900, 600)
    grapherState.rasterize = rasterize
    return grapherState
}

async function renderChart(grapherState: GrapherState): Promise<void> {
    await act(async () => {
        render(<Grapher grapherState={grapherState} />)
    })
}

async function openDownloadModal(
    grapherState: GrapherState,
    tab: "Visualization" | "Data"
): Promise<HTMLElement> {
    await renderChart(grapherState)
    await press(screen.getByRole("button", { name: "Download" }))
    const downloadModal = screen.getByRole("dialog", { name: "Download" })
    await press(within(downloadModal).getByRole("tab", { name: tab }))
    return downloadModal
}

async function press(element: Element): Promise<void> {
    await act(async () => {
        fireEvent.pointerDown(element)
        fireEvent.pointerUp(element)
        fireEvent.click(element)
    })
}

interface TriggeredDownload {
    filename: string
    href: string
    blob?: Blob
}

let fetchMock: ReturnType<typeof vi.fn>
let triggeredDownloads: TriggeredDownload[]
let consoleWarn: ReturnType<typeof vi.spyOn>
let consoleError: ReturnType<typeof vi.spyOn>

beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", ImmediatelyVisibleObserver)

    fetchMock = vi.fn(
        async (): Promise<Response> =>
            new Response("Not found", { status: 404 })
    )
    vi.stubGlobal("fetch", fetchMock)

    const blobsByObjectUrl = new Map<string, Blob>()
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
        const objectUrl = `blob:test/${blobsByObjectUrl.size}`
        blobsByObjectUrl.set(objectUrl, blob as Blob)
        return objectUrl
    })
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined)

    triggeredDownloads = []
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
        this: HTMLAnchorElement
    ) {
        const filename = this.getAttribute("download")
        if (filename === null) return
        const href = this.getAttribute("href") ?? ""
        triggeredDownloads.push({
            filename,
            href,
            blob: blobsByObjectUrl.get(href),
        })
    })

    consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => undefined)
    consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined)
})

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

function requestedUrls(): string[] {
    return fetchMock.mock.calls.map(([input]) => String(input))
}

describe("an external chart without chartPageUrl", () => {
    it("has no chart page", () => {
        const grapherState = loadChart()

        expect(grapherState.canonicalUrl).toBeUndefined()
        expect(grapherState.embedUrl).toBeUndefined()
        expect(grapherState.isServerSideDownloadAvailable).toBe(false)
    })

    it("renders an unlinked title and no share or explore buttons", async () => {
        await renderChart(loadChart())

        const title = screen.getByRole("heading", { level: 1 })
        expect(title).toHaveTextContent("Life expectancy")
        expect(title.querySelector("a")).toBeNull()
        expect(title.closest("a")).toBeNull()
        expect(screen.queryByRole("button", { name: "Share" })).toBeNull()
        expect(
            screen.queryByRole("link", { name: "Explore the data" })
        ).toBeNull()
    })

    it("describes a CSV download and shows no Data API URLs", async () => {
        const downloadModal = await openDownloadModal(loadChart(), "Data")

        expect(downloadModal).toHaveTextContent(
            "The data is provided in CSV format"
        )
        expect(downloadModal).not.toHaveTextContent("ZIP file")
        expect(
            within(downloadModal).queryByRole("heading", { name: "Data API" })
        ).toBeNull()
        expect(downloadModal).not.toHaveTextContent("example.com")
    })

    it("builds the data download in the browser without any request", async () => {
        const downloadModal = await openDownloadModal(loadChart(), "Data")

        await press(
            within(downloadModal).getByRole("button", {
                name: /Download full data/,
            })
        )

        expect(requestedUrls()).toEqual([])
        expect(triggeredDownloads.map((d) => d.filename)).toEqual([
            "life-expectancy.csv",
        ])
        await expect(triggeredDownloads[0].blob!.text()).resolves.toContain(
            "Japan,JPN,2020,84.6"
        )
    })

    it("disables the PNG download when the image cannot be rendered", async () => {
        const downloadModal = await openDownloadModal(
            loadChart({ rasterize: failingRasterize }),
            "Visualization"
        )

        expect(
            within(downloadModal).getByRole("button", { name: /Image \(PNG\)/ })
        ).toBeDisabled()
        expect(downloadModal.querySelector("img[src]")).toBeNull()
    })
})

describe("an external chart with a chartPageUrl", () => {
    it("links to the host page but keeps downloads in the browser", () => {
        const grapherState = loadChart({ chartPageUrl: hostPageUrl })
        grapherState.tab = "table"

        expect(grapherState.canonicalUrl).toBe(`${hostPageUrl}?tab=table`)
        expect(grapherState.isServerSideDownloadAvailable).toBe(false)
    })

    it("links the title to the host page and offers sharing, but no explore button", async () => {
        await renderChart(loadChart({ chartPageUrl: hostPageUrl }))

        const titleLink = screen.getByRole("link", {
            name: "Life expectancy, 2000 to 2020",
        })
        expect(titleLink).toHaveAttribute("href", hostPageUrl)
        expect(titleLink.closest("h1")).not.toBeNull()
        expect(screen.getByRole("button", { name: "Share" })).toBeVisible()
        // hideExploreTheDataButton defaults to true outside an iframe
        expect(
            screen.queryByRole("link", { name: "Explore the data" })
        ).toBeNull()
    })

    it("describes a CSV download and shows no Data API URLs", async () => {
        const downloadModal = await openDownloadModal(
            loadChart({ chartPageUrl: hostPageUrl }),
            "Data"
        )

        expect(downloadModal).toHaveTextContent(
            "The data is provided in CSV format"
        )
        expect(
            within(downloadModal).queryByRole("heading", { name: "Data API" })
        ).toBeNull()
        expect(downloadModal).not.toHaveTextContent(`${hostPageUrl}.`)
    })

    it("builds the data download in the browser without any request", async () => {
        const downloadModal = await openDownloadModal(
            loadChart({ chartPageUrl: hostPageUrl }),
            "Data"
        )

        await press(
            within(downloadModal).getByRole("button", {
                name: /Download full data/,
            })
        )

        expect(requestedUrls()).toEqual([])
        expect(triggeredDownloads.map((d) => d.filename)).toEqual([
            "life-expectancy.csv",
        ])
    })

    it("disables the PNG download rather than fetching it from the host page", async () => {
        const downloadModal = await openDownloadModal(
            loadChart({
                chartPageUrl: hostPageUrl,
                rasterize: failingRasterize,
            }),
            "Visualization"
        )

        expect(
            within(downloadModal).getByRole("button", { name: /Image \(PNG\)/ })
        ).toBeDisabled()
        expect(downloadModal.querySelector("img[src]")).toBeNull()
    })
})

describe("an external chart whose chartPageUrl opts into server-side downloads", () => {
    const loadServedChart = (
        options: { rasterize?: GrapherRasterizeFn } = {}
    ): GrapherState =>
        loadChart({
            chartPageUrl: hostPageUrl,
            enableServerSideDownloads: true,
            ...options,
        })

    it("offers server-side downloads", () => {
        expect(loadServedChart().isServerSideDownloadAvailable).toBe(true)
    })

    it("describes a ZIP download and shows Data API URLs on the chart page", async () => {
        const downloadModal = await openDownloadModal(loadServedChart(), "Data")

        expect(downloadModal).toHaveTextContent("as a ZIP file")
        expect(
            within(downloadModal).getByRole("heading", { name: "Data API" })
        ).toBeVisible()
        expect(downloadModal).toHaveTextContent(
            `${hostPageUrl}.csv?v=1&csvType=full&useColumnShortNames=false`
        )
        expect(downloadModal).toHaveTextContent(
            `${hostPageUrl}.metadata.json?v=1&csvType=full&useColumnShortNames=false`
        )
        expect(downloadModal).toHaveTextContent(
            `=IMPORTDATA("${hostPageUrl}.csv?v=1&csvType=full&useColumnShortNames=false")`
        )
    })

    it("requests the chart page's ZIP, then falls back to a CSV built in the browser when it 404s", async () => {
        const downloadModal = await openDownloadModal(loadServedChart(), "Data")

        await press(
            within(downloadModal).getByRole("button", {
                name: /Download full data/,
            })
        )

        expect(requestedUrls()).toEqual([
            `${hostPageUrl}.zip?v=1&csvType=full&useColumnShortNames=false`,
        ])
        expect(triggeredDownloads.map((d) => d.filename)).toEqual([
            "life-expectancy.csv",
        ])
        await expect(triggeredDownloads[0].blob!.text()).resolves.toContain(
            "Japan,JPN,2020,84.6"
        )
        expect(consoleWarn).toHaveBeenCalledWith(
            "Server-side download failed, falling back to client-side",
            new Error("Server download failed: 404")
        )
        expect(consoleError).not.toHaveBeenCalled()
        expect(screen.queryByRole("alert")).toBeNull()
        expect(downloadModal).toBeInTheDocument()
    })

    it("previews and downloads the PNG from the chart page when the image cannot be rendered", async () => {
        const downloadModal = await openDownloadModal(
            loadServedChart({ rasterize: failingRasterize }),
            "Visualization"
        )
        const fallbackPngUrl = `${hostPageUrl}.png?overlay=download-vis`

        expect(downloadModal.querySelector("img[src]")).toHaveAttribute(
            "src",
            fallbackPngUrl
        )
        await press(
            within(downloadModal).getByRole("button", { name: /Image \(PNG\)/ })
        )
        expect(triggeredDownloads).toEqual([
            { filename: "life-expectancy.png", href: fallbackPngUrl },
        ])
    })
})

describe("a chart rendered without GrapherLoader, as on ourworldindata.org", () => {
    it("offers server-side downloads from its chart page by default", () => {
        const grapherState = new GrapherState({ chartPageUrl: hostPageUrl })

        expect(grapherState.isServerSideDownloadAvailable).toBe(true)
    })
})

/** Reports every observed element as visible, so Grapher renders at once */
class ImmediatelyVisibleObserver {
    constructor(private readonly callback: IntersectionObserverCallback) {}

    observe(target: Element): void {
        queueMicrotask(() =>
            this.callback(
                [
                    {
                        isIntersecting: true,
                        target,
                        intersectionRatio: 1,
                        boundingClientRect: {} as DOMRectReadOnly,
                        intersectionRect: {} as DOMRectReadOnly,
                        rootBounds: null,
                        time: 0,
                    },
                ],
                this as unknown as IntersectionObserver
            )
        )
    }

    unobserve = vi.fn()
    disconnect = vi.fn()
    takeRecords(): IntersectionObserverEntry[] {
        return []
    }
}
