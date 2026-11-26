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

/**
 * The beta runs on wide screens only; below this width every arm behaves as
 * control.
 *
 * Next to the panel, the chart must stay wider than 940px for Grapher to
 * keep its always-open entity selector. The chart is 287px narrower than
 * the page (240px panel plus gutters), so the page must be 1228px wide; the
 * rest allows for a scrollbar, which the media query counts as page width.
 *
 * Keep in sync with $data-perspectives-min-width in DataPerspectives.scss.
 */
export const DATA_PERSPECTIVES_MIN_WIDTH = 1248

export type PerspectivesLayout = "sidebar" | "strip"
export const PERSPECTIVES_LAYOUTS: readonly PerspectivesLayout[] = [
    "sidebar",
    "strip",
]

/**
 * What a reader is offered after choosing a perspective, and where:
 * - `in-dp`: a link to that perspective's article, right below it
 * - `below-list`: the same link, at the end of the list
 * - `below-chart`: the same link, in a bar below the chart
 * - `static`: a link to the page's article that is always at the end of
 *   the list, whether or not a perspective was chosen
 * - `none`: nothing
 */
export type NextStepDesign =
    | "in-dp"
    | "below-list"
    | "below-chart"
    | "static"
    | "none"
export const NEXT_STEP_DESIGNS: readonly NextStepDesign[] = [
    "in-dp",
    "below-list",
    "below-chart",
    "static",
    "none",
]

/**
 * How an entry shows its view:
 * - `side`: a small thumbnail next to the title
 * - `stacked`: the title above a thumbnail the size of those in the
 *   all-charts block (158 x 84)
 * - `none`: the title only
 */
export type ThumbnailDesign = "side" | "stacked" | "none"
export const THUMBNAIL_DESIGNS: readonly ThumbnailDesign[] = [
    "side",
    "stacked",
    "none",
]

/**
 * Preview parameters, honoured outside production only (see
 * getPreviewScript): `?perspectivesArm=panel` shows an arm, and the others
 * switch between designs we are still comparing, e.g.
 * `?perspectivesNextStep=below-chart&perspectivesThumbnails=stacked`.
 */
export const PREVIEW_PARAMS = {
    arm: "perspectivesArm",
    layout: "perspectivesLayout",
    nextStep: "perspectivesNextStep",
    thumbnails: "perspectivesThumbnails",
} as const

export const LAYOUT_BODY_ATTRIBUTE = "data-perspectives-layout"
export const NEXT_STEP_BODY_ATTRIBUTE = "data-perspectives-next-step"
export const THUMBNAILS_BODY_ATTRIBUTE = "data-perspectives-thumbnails"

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
 * Whether the screen is wide enough for the beta. The stylesheet hides the
 * panel on narrower screens; this is the same test for behaviour that isn't
 * styling: opening on the lead perspective, and logging eligibility.
 */
export function isWideEnough(): boolean {
    return (
        typeof window !== "undefined" &&
        window.matchMedia(`(min-width: ${DATA_PERSPECTIVES_MIN_WIDTH}px)`)
            .matches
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

export function readNextStepDesign(): NextStepDesign {
    return readBodyAttribute(NEXT_STEP_BODY_ATTRIBUTE, NEXT_STEP_DESIGNS)
}

export function readThumbnailDesign(): ThumbnailDesign {
    return readBodyAttribute(THUMBNAILS_BODY_ATTRIBUTE, THUMBNAIL_DESIGNS)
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
    var attributes = ${JSON.stringify([
        [PREVIEW_PARAMS.layout, PERSPECTIVES_LAYOUTS, LAYOUT_BODY_ATTRIBUTE],
        [PREVIEW_PARAMS.nextStep, NEXT_STEP_DESIGNS, NEXT_STEP_BODY_ATTRIBUTE],
        [
            PREVIEW_PARAMS.thumbnails,
            THUMBNAIL_DESIGNS,
            THUMBNAILS_BODY_ATTRIBUTE,
        ],
    ])}
    attributes.forEach(function (attribute) {
        var value = choice(attribute[0], attribute[1])
        if (value) body.setAttribute(attribute[2], value)
    })
})()`
}
