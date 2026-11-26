import { type GrapherQueryParams } from "@ourworldindata/types"
import { DATA_PERSPECTIVES_BETA_SLUGS } from "@ourworldindata/utils"

/** One view of a chart: the Grapher query parameters that produce it. */
export type PerspectiveView = Partial<GrapherQueryParams>

/**
 * A titled view of a data page's chart. Choosing one redraws the live chart.
 *
 * Each perspective has two titles for the same view, a question and a claim;
 * a visitor sees one of them (see drawPerspectives).
 */
/** Where a reader can go next: an article that discusses the chart. */
export interface PerspectiveArticle {
    /** Path of the article on our site, without the leading slash */
    slug: string
    title: string
}

export interface Perspective {
    /**
     * Stable and short (at most 12 characters): it is logged with every
     * event, and a panel's ids must fit one 100-character analytics field.
     */
    id: string
    questionTitle: string
    claimTitle: string
    /** Read this through `getPerspectiveView`, never directly. */
    config: PerspectiveView
    /**
     * The article that goes deeper on this perspective. Give perspectives
     * different articles where we have them: a link that is the same for
     * every perspective says nothing about the one just chosen. Falls back
     * to the page's article.
     */
    article?: PerspectiveArticle
}

export interface PerspectivePage {
    /** Grapher slug; must be listed in DATA_PERSPECTIVES_BETA_SLUGS. */
    slug: string
    /**
     * True while the perspectives are stand-ins written to build and test
     * the feature. A test then stops the beta from going live.
     */
    isPlaceholder?: boolean
    /** The perspective the chart opens on in the lead arms. */
    leadPerspectiveId: string
    /** The article for perspectives that don't name their own. */
    article: PerspectiveArticle
    perspectives: Perspective[]
}

/**
 * Perspectives per beta page.
 *
 * To add a page: add its slug to DATA_PERSPECTIVES_BETA_SLUGS
 * (packages/@ourworldindata/utils/src/experiments/constants.ts) and an entry
 * here. To drop one, remove both. A page listed there without an entry here
 * renders as usual in every arm.
 *
 * A `config` holds only what differs from the chart as authored, using the
 * values Grapher writes to the URL (`tab=line`, `country=~SWE`, …). The
 * easiest way to write one is to set the view up on the live chart and copy
 * the query string.
 *
 * EVERYTHING BELOW IS PLACEHOLDER TEXT. The titles were written to exercise
 * the feature (every arm, map and chart tabs, country and time selections)
 * and have not been checked against the data or signed off by an author.
 */
const perspectivePages: PerspectivePage[] = [
    {
        slug: "life-expectancy",
        isPlaceholder: true,
        leadPerspectiveId: "map",
        article: {
            slug: "life-expectancy-how-is-it-calculated-and-how-should-it-be-interpreted",
            title: "Life expectancy: what does this actually mean?",
        },
        perspectives: [
            {
                id: "map",
                questionTitle: "Where do people live longest today?",
                claimTitle:
                    "Life expectancy still differs by decades between countries",
                config: { tab: "map" },
                article: {
                    slug: "life-expectancy-globally",
                    title: "Twice as long – life expectancy around the world",
                },
            },
            {
                id: "sweden",
                questionTitle:
                    "How has life expectancy in Sweden changed since 1751?",
                claimTitle: "Sweden's records show how recent long lives are",
                config: { tab: "line", country: "~SWE" },
                article: {
                    slug: "its-not-just-about-child-mortality-life-expectancy-improved-at-all-ages",
                    title: "It’s not just about child mortality; life expectancy increased at all ages",
                },
            },
            {
                id: "since-1950",
                questionTitle: "Which regions gained most since 1950?",
                claimTitle: "Every region has gained years of life since 1950",
                config: { tab: "line", time: "1950..latest" },
            },
            {
                id: "japan-us",
                questionTitle: "How do Japan and the United States compare?",
                claimTitle:
                    "Japan overtook the United States in the 20th century",
                config: {
                    tab: "line",
                    country: "JPN~USA",
                    time: "1900..latest",
                },
                article: {
                    slug: "us-life-expectancy-low",
                    title: "Why is life expectancy in the US lower than in other rich countries?",
                },
            },
            {
                id: "africa-map",
                questionTitle: "How does life expectancy vary across Africa?",
                claimTitle: "Life expectancy varies widely within Africa",
                config: { tab: "map", region: "Africa" },
                article: {
                    slug: "art-lives-saved",
                    title: "Antiretroviral therapy has saved millions of lives from AIDS and could save more",
                },
            },
        ],
    },
    {
        slug: "population-density",
        isPlaceholder: true,
        leadPerspectiveId: "compare",
        article: {
            slug: "most-densely-populated-countries",
            title: "Which countries are most densely populated?",
        },
        perspectives: [
            {
                id: "compare",
                questionTitle:
                    "How dense are Bangladesh, the Netherlands and the US?",
                claimTitle:
                    "Bangladesh is far denser than the Netherlands or the US",
                config: {
                    tab: "line",
                    country: "BGD~NLD~USA",
                    time: "1950..2023",
                },
            },
            {
                id: "world",
                questionTitle:
                    "How has the world's density changed since 1800?",
                claimTitle:
                    "The world has become several times denser since 1800",
                config: {
                    tab: "line",
                    country: "~OWID_WRL",
                    time: "1800..2023",
                },
                article: {
                    slug: "world-population-cartogram",
                    title: "The map we need if we want to think about how global living conditions are changing",
                },
            },
            {
                id: "map-1950",
                questionTitle: "What did the map look like in 1950?",
                claimTitle:
                    "In 1950 far fewer countries were densely populated",
                config: { tab: "map", time: "1950" },
            },
            {
                id: "asia",
                questionTitle: "Where is Asia most densely populated?",
                claimTitle: "South Asia stands out on the map of density",
                config: { tab: "map", region: "Asia" },
            },
        ],
    },
    {
        slug: "daily-per-capita-caloric-supply",
        isPlaceholder: true,
        leadPerspectiveId: "four",
        article: {
            slug: "does-population-growth-lead-to-hunger-and-famine",
            title: "Does population growth lead to hunger and famine?",
        },
        perspectives: [
            {
                id: "four",
                questionTitle:
                    "How has food supply changed in China, India and the US?",
                claimTitle: "China's food supply per person rose steeply",
                config: {
                    tab: "line",
                    country: "CHN~IND~USA~GBR",
                    time: "1961..latest",
                },
            },
            {
                id: "map",
                questionTitle: "Where is food supply per person lowest?",
                claimTitle:
                    "Food supply per person is lowest in parts of Africa",
                config: { tab: "map" },
                article: {
                    slug: "food-supply",
                    title: "Food Supply",
                },
            },
            {
                id: "since-1800",
                questionTitle:
                    "How has the UK's food supply changed since 1800?",
                claimTitle: "The UK's food supply has risen since 1800",
                config: { tab: "line", country: "~GBR", time: "1800..latest" },
                article: {
                    slug: "breaking-the-malthusian-trap",
                    title: "Breaking out of the Malthusian trap",
                },
            },
        ],
    },
    {
        slug: "number-of-natural-disaster-events",
        isPlaceholder: true,
        leadPerspectiveId: "types",
        article: {
            slug: "disaster-database-limitations",
            title: "Is the number of natural disasters increasing?",
        },
        perspectives: [
            {
                id: "types",
                questionTitle: "Which kinds of disaster are reported most?",
                claimTitle: "Floods and extreme weather make up most reports",
                config: {
                    country: "Flood~Extreme weather~Drought~Earthquake",
                    time: "1970..latest",
                },
            },
            {
                id: "quakes",
                questionTitle: "Have reported earthquakes increased?",
                claimTitle: "Reported earthquakes rose far less than floods",
                config: { country: "~Earthquake" },
            },
            {
                id: "since-2000",
                questionTitle: "What has happened since 2000?",
                claimTitle:
                    "Reported disasters have not kept rising since 2000",
                config: { time: "2000..latest" },
            },
        ],
    },
    {
        slug: "share-of-adults-who-smoke",
        isPlaceholder: true,
        leadPerspectiveId: "trend",
        article: {
            slug: "smoking-big-problem-in-brief",
            title: "Smoking: How large of a global problem is it? And how can we make progress against it?",
        },
        perspectives: [
            {
                id: "trend",
                questionTitle: "Is smoking falling in the largest countries?",
                claimTitle: "Smoking has fallen in most large countries",
                config: { tab: "line" },
            },
            {
                id: "ranking",
                questionTitle: "How do these countries rank today?",
                claimTitle:
                    "Smoking rates differ several-fold between countries",
                config: { tab: "discrete-bar" },
                article: {
                    slug: "which-countries-smoke-most",
                    title: "In which countries do people smoke the most?",
                },
            },
            {
                id: "map-2000",
                questionTitle: "What did the map look like in 2000?",
                claimTitle: "In 2000 smoking was more common almost everywhere",
                config: { tab: "map", time: "2000" },
                article: {
                    slug: "which-countries-smoke-most",
                    title: "In which countries do people smoke the most?",
                },
            },
            {
                id: "europe",
                questionTitle: "Where in Europe is smoking most common?",
                claimTitle: "Smoking is more common in eastern Europe",
                config: { tab: "map", region: "Europe" },
            },
        ],
    },
]

const pagesBySlug = new Map(
    perspectivePages
        .filter((page) => DATA_PERSPECTIVES_BETA_SLUGS.includes(page.slug))
        .map((page) => [page.slug, page])
)

/** All pages that have perspectives, for tests and tooling. */
export function getAllPerspectivePages(): PerspectivePage[] {
    return perspectivePages
}

/** The perspectives of a beta data page, if it has any. */
export function getPerspectivePage(
    slug: string | undefined
): PerspectivePage | undefined {
    return slug ? pagesBySlug.get(slug) : undefined
}

/**
 * The chart view a perspective shows.
 *
 * Everything that draws, compares or applies a perspective goes through this
 * function. If a perspective later becomes several steps (a view plus a
 * caption each), this is the one place that changes: return the first step's
 * view here and add a sibling that returns them all.
 */
export function getPerspectiveView(perspective: Perspective): PerspectiveView {
    return perspective.config
}

/** The article to offer after a perspective is chosen. */
export function getPerspectiveArticle(
    page: PerspectivePage,
    perspective: Perspective
): PerspectiveArticle {
    return perspective.article ?? page.article
}

export function getLeadPerspective(page: PerspectivePage): Perspective {
    const lead = page.perspectives.find(
        (perspective) => perspective.id === page.leadPerspectiveId
    )
    if (!lead)
        throw new Error(
            `Data perspectives: page "${page.slug}" has no perspective with its lead id "${page.leadPerspectiveId}"`
        )
    return lead
}
