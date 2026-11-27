import { type GrapherQueryParams } from "@ourworldindata/types"
import { DATA_PERSPECTIVES_BETA_SLUGS } from "@ourworldindata/utils"
import { perspectivePages } from "./perspectivePagesData.js"

/** One view of a chart: the Grapher query parameters that produce it. */
export type PerspectiveView = Partial<GrapherQueryParams>

/** Where a reader can go next: an article that discusses the chart. */
export interface PerspectiveArticle {
    /** Path of the article on our site, without the leading slash */
    slug: string
    title: string
    /** Shown by the next-step design that has room for them */
    authors?: string[]
    excerpt?: string
}

/**
 * A titled view of a data page's chart. Choosing one redraws the live chart.
 *
 * Each perspective has two titles for the same view, a question and a claim;
 * a visitor sees one of them (see drawPerspectives).
 */
export interface Perspective {
    /**
     * Stable and short (at most 12 characters): it is logged with every
     * event, and a panel's ids must fit one 100-character analytics field.
     */
    id: string
    questionTitle: string
    claimTitle: string
    /**
     * The view: only what differs from the chart as authored, using the
     * values Grapher writes to the URL (`tab=line`, `country=~SWE`, …). The
     * easiest way to write one is to set the view up on the live chart and
     * copy the query string. Read it through `getPerspectiveView`, never
     * directly.
     */
    config: PerspectiveView
    /**
     * The article that goes deeper on this perspective. Give perspectives
     * different articles where we have them: a link that is the same for
     * every perspective says nothing about the one just chosen. Falls back
     * to the page's article.
     */
    article?: PerspectiveArticle
}

/**
 * The perspectives of one beta data page; the pages are listed in
 * perspectivePagesData.ts.
 *
 * To add a page: add its slug to DATA_PERSPECTIVES_BETA_SLUGS
 * (packages/@ourworldindata/utils/src/experiments/constants.ts) and an entry
 * there. To drop one, remove both. A page listed without an entry renders as
 * usual in every arm.
 */
export interface PerspectivePage {
    /** Grapher slug; must be listed in DATA_PERSPECTIVES_BETA_SLUGS. */
    slug: string
    /**
     * True until an author has signed off the page's perspectives. A test
     * stops the beta from going live while a listed page still has it.
     */
    isPlaceholder?: boolean
    /** The perspective the chart opens on in the lead arms. */
    leadPerspectiveId: string
    /** The article for perspectives that don't name their own. */
    article: PerspectiveArticle
    perspectives: Perspective[]
}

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
