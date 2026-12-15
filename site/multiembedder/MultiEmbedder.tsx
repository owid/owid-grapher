import * as _ from "lodash-es"
import {
    GrapherProgrammaticInterface,
    GRAPHER_EMBEDDED_FIGURE_ATTR,
    migrateGrapherConfigToLatestVersion,
    GRAPHER_NARRATIVE_CHART_CONFIG_FIGURE_ATTR,
    renderGrapherIntoContainer,
} from "@ourworldindata/grapher"
import {
    fetchText,
    isPresent,
    Url,
    fetchWithRetry,
    NarrativeChartInfo,
} from "@ourworldindata/utils"
import { action, makeObservable } from "mobx"
import {
    Explorer,
    ExplorerProps,
    EXPLORER_EMBEDDED_FIGURE_SELECTOR,
    buildExplorerProps,
} from "@ourworldindata/explorer"
import { GRAPHER_PREVIEW_CLASS } from "@ourworldindata/types"
import {
    ADMIN_BASE_URL,
    FONTS_CSS_URL,
    BAKED_GRAPHER_URL,
    CATALOG_URL,
    DATA_API_URL,
    GRAPHER_DYNAMIC_CONFIG_URL,
} from "../../settings/clientSettings.mjs"
import { match } from "ts-pattern"
import { createRoot } from "react-dom/client"

type EmbedType = "grapher" | "explorer" | "narrativeChart"

const figuresFromDOM = (
    container: HTMLElement | Document = document,
    selector: string
) =>
    Array.from(
        container.querySelectorAll<HTMLElement>(`*[${selector}]`)
    ).filter(isPresent)

class MultiEmbedder {
    private readonly figuresObserver: IntersectionObserver | undefined
    private isPreviewing?: boolean

    constructor() {
        makeObservable(this)
        if (typeof window !== "undefined" && "IntersectionObserver" in window) {
            this.figuresObserver = new IntersectionObserver(
                this.onIntersecting.bind(this),
                {
                    rootMargin: "200%",
                }
            )
        } else if (typeof window === "object" && typeof document === "object") {
            // only show the warning when we're in something that roughly resembles a browser
            console.warn(
                "IntersectionObserver not available; interactive embeds won't load on this page"
            )
        }
    }

    /**
     * Finds all <figure data-grapher-src="..."> and <figure
     * data-explorer-src="..."> elements in the document and loads the
     * iframeless interactive charts when the user's viewport approaches them.
     * Uses an IntersectionObserver (see constructor).
     *
     * BEWARE: this method is hardcoded in some scripts, make sure to check
     * thoroughly before making any changes.
     */
    embedAll(isPreviewing?: boolean) {
        this.observeFigures(undefined, isPreviewing)
    }

    /**
     * Make the embedder aware of new <figure> elements that are injected into the DOM.
     *
     * Use this when you programmatically create/replace charts.
     */
    observeFigures(
        container: HTMLElement | Document = document,
        isPreviewing?: boolean
    ) {
        this.isPreviewing = isPreviewing
        const figures = figuresFromDOM(container, GRAPHER_EMBEDDED_FIGURE_ATTR)
            .concat(
                figuresFromDOM(container, EXPLORER_EMBEDDED_FIGURE_SELECTOR)
            )
            .concat(
                figuresFromDOM(
                    container,
                    GRAPHER_NARRATIVE_CHART_CONFIG_FIGURE_ATTR
                )
            )

        figures.forEach((figure) => {
            this.figuresObserver?.observe(figure)
        })
    }

    async onIntersecting(entries: IntersectionObserverEntry[]) {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                void this.renderInteractiveFigure(entry.target)
            }
        })
    }

    async renderExplorerIntoFigure(figure: Element) {
        const explorerUrl = figure.getAttribute(
            EXPLORER_EMBEDDED_FIGURE_SELECTOR
        )

        if (!explorerUrl) return

        const { fullUrl, queryStr } = Url.fromURL(explorerUrl)

        const html = await fetchText(fullUrl)
        const props: ExplorerProps = await buildExplorerProps(html, queryStr)

        const root = createRoot(figure)
        root.render(<Explorer {...props} />)
    }

    private async _renderGrapherComponentIntoFigure(
        figure: Element,
        {
            configUrl,
            embedUrl,
            chartPageBaseUrl,
            additionalConfig,
        }: {
            configUrl: string
            embedUrl?: Url
            chartPageBaseUrl?: string
            additionalConfig?: Partial<GrapherProgrammaticInterface>
        }
    ) {
        const { queryStr } = embedUrl ?? {}

        figure.classList.remove(GRAPHER_PREVIEW_CLASS)
        const common: GrapherProgrammaticInterface = {
            isEmbeddedInAnOwidPage: true,
            queryStr,
            adminBaseUrl: ADMIN_BASE_URL,
            fontsCssUrl: FONTS_CSS_URL,
        }

        const fetchedGrapherPageConfig = await fetchWithRetry(configUrl).then(
            (res) => res.json()
        )
        const grapherPageConfig = migrateGrapherConfigToLatestVersion(
            fetchedGrapherPageConfig
        )

        const config = _.merge(
            {}, // merge mutates the first argument
            grapherPageConfig,
            common,
            additionalConfig
        )
        if (chartPageBaseUrl && config.slug)
            config.chartPageUrl = `${chartPageBaseUrl}/${config.slug}`

        renderGrapherIntoContainer({
            config,
            container: figure,
            dataApiUrl: DATA_API_URL,
            catalogUrl: CATALOG_URL,
            noCache: this.isPreviewing,
        })
    }

    async renderGrapherIntoFigure(figure: Element) {
        const embedUrlRaw = figure.getAttribute(GRAPHER_EMBEDDED_FIGURE_ATTR)
        if (!embedUrlRaw) return
        const embedUrl = Url.fromURL(embedUrlRaw)

        const configUrl = `${GRAPHER_DYNAMIC_CONFIG_URL}/${embedUrl.slug}.config.json${this.isPreviewing ? "?nocache" : ""}`

        await this._renderGrapherComponentIntoFigure(figure, {
            configUrl,
            embedUrl,
            chartPageBaseUrl: BAKED_GRAPHER_URL,
        })
    }

    async renderNarrativeChartIntoFigure(figure: Element) {
        const narrativeChartInfoRaw = figure.getAttribute(
            GRAPHER_NARRATIVE_CHART_CONFIG_FIGURE_ATTR
        )
        if (!narrativeChartInfoRaw) return
        const narrativeChartInfo: NarrativeChartInfo = JSON.parse(
            narrativeChartInfoRaw
        )
        if (!narrativeChartInfo) return

        const configUrl = `${GRAPHER_DYNAMIC_CONFIG_URL}/by-uuid/${narrativeChartInfo.chartConfigId}.config.json${this.isPreviewing ? "?nocache" : ""}`

        await this._renderGrapherComponentIntoFigure(figure, {
            configUrl,
            additionalConfig: {
                hideRelatedQuestion: true,
                hideShareButton: true,
                hideExploreTheDataButton: false,
                narrativeChartContext: {
                    name: narrativeChartInfo.name,
                    parentChartSlug: narrativeChartInfo.parentChartSlug,
                    parentChartPageUrl: `${BAKED_GRAPHER_URL}/${narrativeChartInfo.parentChartSlug}`,
                    parentChartQueryParams:
                        narrativeChartInfo.queryParamsForParentChart,
                },
            },
        })
    }

    @action.bound
    async renderInteractiveFigure(figure: Element) {
        const isExplorer = figure.hasAttribute(
            EXPLORER_EMBEDDED_FIGURE_SELECTOR
        )
        const isNarrativeChart = figure.hasAttribute(
            GRAPHER_NARRATIVE_CHART_CONFIG_FIGURE_ATTR
        )

        const embedType: EmbedType = isExplorer
            ? "explorer"
            : isNarrativeChart
              ? "narrativeChart"
              : "grapher"

        // Stop observing visibility as soon as possible
        this.figuresObserver?.unobserve(figure)

        await match(embedType)
            .with("explorer", () => this.renderExplorerIntoFigure(figure))
            .with("narrativeChart", () =>
                this.renderNarrativeChartIntoFigure(figure)
            )
            .with("grapher", () => this.renderGrapherIntoFigure(figure))
            .exhaustive()
    }
}

export const MultiEmbedderSingleton = new MultiEmbedder()
