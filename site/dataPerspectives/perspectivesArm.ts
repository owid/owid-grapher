import {
    DATA_PERSPECTIVES_ARMS,
    DATA_PERSPECTIVES_EXPERIMENT_ID,
    EXPERIMENT_ARM_SEPARATOR,
    EXPERIMENT_PREFIX,
    type DataPerspectivesArm,
} from "@ourworldindata/utils"

/**
 * The experiments middleware adds `exp-data-perspectives-v1--<arm>` to <body>
 * on the beta pages. That class is the single source of truth for a visitor's
 * arm, for the stylesheets and for the components alike.
 */
export const DATA_PERSPECTIVES_ARM_CLASS_PREFIX = `${EXPERIMENT_PREFIX}-${DATA_PERSPECTIVES_EXPERIMENT_ID}${EXPERIMENT_ARM_SEPARATOR}`

const ARMS: readonly string[] = Object.values(DATA_PERSPECTIVES_ARMS)

/** Keep in sync with `md-up`, which DataPerspectives.scss uses. */
const DESKTOP_MEDIA_QUERY = "(min-width: 961px)"

export type PerspectivesLayout = "sidebar" | "strip"
export const PERSPECTIVES_LAYOUTS: readonly PerspectivesLayout[] = [
    "sidebar",
    "strip",
]

/** Where the link to the article shows up after a perspective is chosen. */
export type ArticleLinkDesign = "inline" | "footer" | "banner"
export const ARTICLE_LINK_DESIGNS: readonly ArticleLinkDesign[] = [
    "inline",
    "footer",
    "banner",
]

/**
 * Preview parameters, honoured outside production only (see
 * getPreviewScript): `?perspectivesArm=panel` shows an arm,
 * `?perspectivesLayout=strip` and `?perspectivesArticleLink=banner` switch
 * between the designs we are still comparing.
 */
export const PREVIEW_PARAMS = {
    arm: "perspectivesArm",
    layout: "perspectivesLayout",
    articleLink: "perspectivesArticleLink",
} as const

export const LAYOUT_BODY_ATTRIBUTE = "data-perspectives-layout"
export const ARTICLE_LINK_BODY_ATTRIBUTE = "data-perspectives-article-link"

export function armShowsPanel(arm: DataPerspectivesArm | undefined): boolean {
    return (
        arm === DATA_PERSPECTIVES_ARMS.panel ||
        arm === DATA_PERSPECTIVES_ARMS.panelLeadDefault
    )
}

export function armOpensOnLead(arm: DataPerspectivesArm | undefined): boolean {
    return (
        arm === DATA_PERSPECTIVES_ARMS.leadDefault ||
        arm === DATA_PERSPECTIVES_ARMS.panelLeadDefault
    )
}

/**
 * The visitor's arm, read from <body>. Undefined on the server and outside
 * the experiment, where the page behaves as the control arm.
 */
export function readArm(): DataPerspectivesArm | undefined {
    if (typeof document === "undefined") return undefined
    for (const className of document.body.classList) {
        if (!className.startsWith(DATA_PERSPECTIVES_ARM_CLASS_PREFIX)) continue
        const arm = className.slice(DATA_PERSPECTIVES_ARM_CLASS_PREFIX.length)
        if (ARMS.includes(arm)) return arm as DataPerspectivesArm
    }
    return undefined
}

/**
 * The beta is desktop only. The stylesheet hides the panel on smaller
 * screens; this is the same test for behaviour that isn't styling, i.e.
 * whether the chart opens on the lead perspective.
 */
export function isDesktopViewport(): boolean {
    return (
        typeof window !== "undefined" &&
        window.matchMedia(DESKTOP_MEDIA_QUERY).matches
    )
}

function readBodyAttribute<T extends string>(
    attribute: string,
    allowed: readonly T[]
): T {
    const value =
        typeof document === "undefined"
            ? null
            : document.body.getAttribute(attribute)
    return allowed.find((option) => option === value) ?? allowed[0]
}

export function readLayout(): PerspectivesLayout {
    return readBodyAttribute(LAYOUT_BODY_ATTRIBUTE, PERSPECTIVES_LAYOUTS)
}

export function readArticleLinkDesign(): ArticleLinkDesign {
    return readBodyAttribute(ARTICLE_LINK_BODY_ATTRIBUTE, ARTICLE_LINK_DESIGNS)
}

/**
 * Source of the inline script that applies the preview parameters to <body>
 * before first paint, so a previewed arm lays out exactly as the real one
 * would (the middleware sets the same class on the server).
 *
 * Grapher rewrites the query string as soon as the chart is ready, which
 * drops the preview parameters from the URL. So each choice is also kept in
 * sessionStorage: it lasts across reloads and other beta pages in the same
 * tab, until another value is passed (`?perspectivesArm=off` clears it).
 */
export function getPreviewScript(): string {
    return `(function () {
    var params = new URLSearchParams(window.location.search)
    var body = document.body
    function choice(param, allowed) {
        var value = params.get(param)
        try {
            if (value !== null) window.sessionStorage.setItem(param, value)
            else value = window.sessionStorage.getItem(param)
        } catch (e) {}
        return allowed.indexOf(value) > -1 ? value : null
    }
    var prefix = ${JSON.stringify(DATA_PERSPECTIVES_ARM_CLASS_PREFIX)}
    var arm = choice(${JSON.stringify(PREVIEW_PARAMS.arm)}, ${JSON.stringify(ARMS)})
    if (arm) {
        body.className = body.className
            .split(/\\s+/)
            .filter(function (name) { return name && name.indexOf(prefix) !== 0 })
            .concat(prefix + arm)
            .join(" ")
    }
    var layout = choice(${JSON.stringify(PREVIEW_PARAMS.layout)}, ${JSON.stringify(PERSPECTIVES_LAYOUTS)})
    if (layout) body.setAttribute(${JSON.stringify(LAYOUT_BODY_ATTRIBUTE)}, layout)
    var articleLink = choice(${JSON.stringify(PREVIEW_PARAMS.articleLink)}, ${JSON.stringify(ARTICLE_LINK_DESIGNS)})
    if (articleLink) body.setAttribute(${JSON.stringify(ARTICLE_LINK_BODY_ATTRIBUTE)}, articleLink)
})()`
}
