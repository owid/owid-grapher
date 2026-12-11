import {
    Choice,
    ChoicesEnriched,
    Dimension,
    DimensionEnriched,
    DimensionPresentationType,
    IndicatorsAfterPreProcessing,
    IndicatorTitleWithFragments,
    joinTitleFragments,
    MultiDimDimensionChoices,
    View,
    ViewEnriched,
    OwidChartDimensionInterface,
    DimensionProperty,
    MultiDimDataPageConfigEnriched,
    MultiDimExplorerPresentation,
    normalizeDescriptionKey,
    OwidVariableWithSourceAndDimension,
} from "@ourworldindata/types"
import * as _ from "lodash-es"
import { merge, omitNotApplicableDimensions } from "./Util"

/**
 * How filterToAvailableChoices treats choices that don't lead to an
 * available view:
 * - `find-closest` replaces them with the closest available choice, so the
 *   result always selects a view. Used by the client when navigating.
 * - `fill-unspecified` keeps the given choices as they are and only fills in
 *   dimensions without a choice, so the result may not select any view.
 *   Useful for resolving URLs, where a wrong choice shouldn't silently
 *   resolve to a different view.
 */
type FilterToAvailableChoicesMode = "find-closest" | "fill-unspecified"

interface FilterToAvailableResult {
    selectedChoices: MultiDimDimensionChoices
    dimensionsWithAvailableChoices: Record<string, DimensionEnriched>
}

export interface ResolveMultiDimChoicesResult<TView> {
    selectedChoices: MultiDimDimensionChoices
    availableChoiceSlugsByDimension: Record<string, Set<string | null>>
    matchingViews: TView[]
}

/**
 * Resolves dimension choices left-to-right against the available views:
 * - If a dimension doesn't apply to any remaining view (every remaining view
 *   has `null` for it), it resolves to `null`, ignoring any requested value.
 * - Otherwise, if a requested choice is given: in `fill-unspecified` mode it
 *   is kept as-is (even if it matches no view); in `find-closest` mode it is
 *   kept when available, and otherwise adapted.
 * - When a dimension has no requested choice (or needs adaptation), it prefers
 *   `preferredChoices[dim]` if available and otherwise takes the first
 *   remaining view's choice.
 */
export function resolveMultiDimChoices<
    TView extends { dimensions: MultiDimDimensionChoices },
>({
    dimensionSlugs,
    views,
    selectedChoices,
    mode = "find-closest",
    preferredChoices,
}: {
    dimensionSlugs: string[]
    views: readonly TView[]
    selectedChoices: MultiDimDimensionChoices
    mode?: FilterToAvailableChoicesMode
    preferredChoices?: MultiDimDimensionChoices
}): ResolveMultiDimChoicesResult<TView> {
    const updatedSelectedChoices: MultiDimDimensionChoices = {}
    const availableChoiceSlugsByDimension: Record<
        string,
        Set<string | null>
    > = {}
    let availableViews = views

    for (const dimSlug of dimensionSlugs) {
        const availableChoiceSlugs = new Set(
            availableViews.map((view) => view.dimensions[dimSlug])
        )
        availableChoiceSlugsByDimension[dimSlug] = availableChoiceSlugs

        const choice = selectedChoices[dimSlug]
        // The choices to the left decide whether a dimension applies (see
        // validateMultiDimViewDimensions). When it doesn't, any given choice
        // is ignored, so e.g. a URL with a stale value still resolves.
        const isNotApplicable =
            availableViews.length > 0 &&
            availableChoiceSlugs.size === 1 &&
            availableChoiceSlugs.has(null)

        let resolved: string | null | undefined
        if (isNotApplicable) {
            resolved = null
        } else if (
            choice &&
            (mode === "fill-unspecified" || availableChoiceSlugs.has(choice))
        ) {
            resolved = choice
        } else if (availableViews.length > 0) {
            const preferred = preferredChoices?.[dimSlug]
            resolved =
                preferred && availableChoiceSlugs.has(preferred)
                    ? preferred
                    : availableViews[0].dimensions[dimSlug]
        }

        if (resolved !== undefined) {
            updatedSelectedChoices[dimSlug] = resolved
            availableViews = availableViews.filter(
                (view) => view.dimensions[dimSlug] === resolved
            )
        }
    }

    return {
        selectedChoices: updatedSelectedChoices,
        availableChoiceSlugsByDimension,
        matchingViews: [...availableViews],
    }
}

export class MultiDimDataPageConfig {
    private constructor(
        public readonly config: MultiDimDataPageConfigEnriched
    ) {}

    static fromJson(jsonString: string): MultiDimDataPageConfig {
        return new MultiDimDataPageConfig(JSON.parse(jsonString))
    }

    static fromObject(
        obj: MultiDimDataPageConfigEnriched
    ): MultiDimDataPageConfig {
        return new MultiDimDataPageConfig(obj)
    }

    private static getEnrichedChoicesFields(
        choices: Choice[]
    ): ChoicesEnriched {
        return {
            choices,
            choicesBySlug: _.keyBy(choices, "slug"),
            choicesByGroup: _.groupBy(choices, "group"),
        }
    }

    get dimensions(): Record<string, DimensionEnriched> {
        const dimensionsEnriched = this.config.dimensions.map((dimension) => ({
            ...dimension,
            ...MultiDimDataPageConfig.getEnrichedChoicesFields(
                dimension.choices
            ),
        }))
        return _.keyBy(dimensionsEnriched, "slug")
    }

    filterViewsByDimensions(
        dimensions: MultiDimDimensionChoices
    ): ViewEnriched[] {
        return this.config.views.filter((view) => {
            for (const [dimensionSlug, choiceSlug] of Object.entries(
                dimensions
            )) {
                if (view.dimensions[dimensionSlug] !== choiceSlug) return false
            }
            return true
        })
    }

    // This'll only ever find one or zero views, and will throw an error
    // if more than one matching views were found
    findViewByDimensions(
        dimensions: MultiDimDimensionChoices
    ): ViewEnriched | undefined {
        const matchingViews = this.filterViewsByDimensions(dimensions)
        if (matchingViews.length === 0) return undefined
        if (matchingViews.length > 1) {
            throw new Error(
                `Multiple views found for dimensions ${JSON.stringify(
                    dimensions
                )}`
            )
        }
        return matchingViews[0]
    }

    /**
     * This checks if matching views are available for the selected choices, and otherwise
     * adapts them in such a way that they are available, in the following way:
     * - Go through the choices left-to-right. The current dimension we're looking at is called `cur`.
     * - If there is at least one available view for choices[leftmost, ..., cur], continue.
     * - Otherwise, for dimension `cur`, find the first choice that has at least one available view.
     * - If `cur` doesn't apply to the views available for choices[leftmost, ..., cur - 1],
     *   it's set to `null`, whatever its given choice.
     *
     * With `mode: "fill-unspecified"`, the given choices are never adapted; only dimensions
     * without a choice (missing or empty) are filled in as above.
     *
     * The method returns two values:
     * - `selectedChoices` is the updated version of the input `selectedChoices`, where choices have been adapted to make sure there are available views. It is fully-qualified, i.e. it has choices for all dimensions. In `fill-unspecified` mode, it can instead select no view, and dimensions right of a choice that matches no view are left out.
     * - `dimensionsWithAvailableChoices` indicates for each dimension which choices are available, and excludes the ones that are excluded by choices left of it.
     *
     * - @marcelgerber, 2024-07-22
     */
    filterToAvailableChoices(
        selectedChoices: MultiDimDimensionChoices,
        { mode = "find-closest" }: { mode?: FilterToAvailableChoicesMode } = {}
    ): FilterToAvailableResult {
        const dimensions = this.dimensions
        const {
            selectedChoices: updatedSelectedChoices,
            availableChoiceSlugsByDimension,
        } = resolveMultiDimChoices({
            dimensionSlugs: Object.keys(dimensions),
            views: this.config.views,
            selectedChoices,
            mode,
        })
        const dimensionsWithAvailableChoices = _.mapValues(
            dimensions,
            (dim, dimSlug) => {
                const availableChoiceSlugs =
                    availableChoiceSlugsByDimension[dimSlug]
                return {
                    ...dim,
                    ...MultiDimDataPageConfig.getEnrichedChoicesFields(
                        dim.choices.filter((c) =>
                            availableChoiceSlugs.has(c.slug)
                        )
                    ),
                }
            }
        )

        return {
            selectedChoices: updatedSelectedChoices,
            dimensionsWithAvailableChoices,
        }
    }

    getDefaultSelectedChoices(): MultiDimDimensionChoices {
        return this.filterToAvailableChoices({}).selectedChoices
    }

    getDefaultView(): ViewEnriched | undefined {
        return this.findViewByDimensions(this.getDefaultSelectedChoices())
    }

    mergeViewMetadata(
        dimensions: MultiDimDimensionChoices,
        variableMetadata: OwidVariableWithSourceAndDimension
    ): OwidVariableWithSourceAndDimension {
        const mdimConfigView = this.findViewByDimensions(dimensions)

        const merged = merge(
            variableMetadata,
            this.config.metadata ?? {},
            mdimConfigView?.metadata ?? {}
        )
        // Configs written before the string migration hold descriptionKey arrays.
        merged.descriptionKey = normalizeDescriptionKey(merged.descriptionKey)
        return merged
    }

    findViewDimensionsByConfigId(
        viewConfigId: string
    ): MultiDimDimensionChoices | null {
        const view = this.config.views.find(
            (v) => v.fullConfigId === viewConfigId
        )
        return view?.dimensions ?? null
    }

    static viewToDimensionsConfig(
        view?: View<IndicatorsAfterPreProcessing>
    ): OwidChartDimensionInterface[] {
        const dimensions: OwidChartDimensionInterface[] = []
        if (!view?.indicators) return dimensions
        if (view.indicators.y) {
            dimensions.push(
                ...view.indicators.y.map(({ id, display }) => ({
                    property: DimensionProperty.y,
                    variableId: id,
                    display,
                }))
            )
        }
        for (const property of [
            DimensionProperty.x,
            DimensionProperty.size,
            DimensionProperty.color,
            DimensionProperty.map,
        ] as const) {
            const indicator = view.indicators[property]
            if (indicator)
                dimensions.push({
                    property,
                    variableId: indicator.id,
                    display: indicator.display,
                })
        }
        return dimensions
    }
}

/**
 * The page title of a multi-dim data page: the title plus its fragments
 * (title variant, short attribution), without the site-name suffix, e.g.
 * "Childhood vaccination coverage - by vaccine".
 */
export function getMultiDimPageTitle(
    title: IndicatorTitleWithFragments
): string {
    const fragments = joinTitleFragments(
        title.attributionShort,
        title.titleVariant
    )
    return fragments ? `${title.title} - ${fragments}` : title.title
}

/**
 * Which control a dimension should be rendered as. An explicit
 * `presentation.type` in the config takes precedence; otherwise dimensions with at
 * most two ungrouped choices render as a toggle group (at most four when the
 * page has only this one dimension, so there's room for a wider control),
 * dropdowns offering at least ten choices get a search field, and
 * everything else is a plain dropdown.
 *
 * Toggle group or dropdown is decided on the dimension's full choice list and
 * the config's total number of dimensions, so a control doesn't switch type
 * as other selections change. The search field is decided on the number of
 * choices currently available (`availableChoiceCount`): what matters is how
 * many options the menu actually lists, and at worst the field comes and goes
 * within the same dropdown. A dimension the heuristic gets wrong can always
 * set `presentation.type` explicitly.
 *
 * The result, explicit or not, is a recommendation: toggle buttons that
 * don't fit the controls row are rendered as a dropdown instead (see
 * MeasuredDimensionToggleButtons).
 */
export function resolveDimensionPresentationType({
    dimension,
    numberOfDimensions,
    availableChoiceCount,
}: {
    dimension: Dimension
    numberOfDimensions: number
    availableChoiceCount: number
}): DimensionPresentationType {
    if (dimension.presentation?.type) return dimension.presentation.type
    const hasGroups = dimension.choices.some((choice) => choice.group)
    const maxToggleChoices = numberOfDimensions === 1 ? 4 : 2
    if (dimension.choices.length <= maxToggleChoices && !hasGroups)
        return "toggle-buttons"
    return availableChoiceCount >= 10 ? "dropdown-with-search" : "dropdown"
}

export function isMultiDimDataExplorer<
    Config extends { presentation?: MultiDimExplorerPresentation },
>(
    config: Config
): config is Config & { presentation: MultiDimExplorerPresentation } {
    return config.presentation?.pageType === "data-explorer"
}

export const extractMultiDimChoicesFromSearchParams = (
    searchParams: URLSearchParams,
    config: MultiDimDataPageConfig
): MultiDimDimensionChoices => {
    const dimensions = config.dimensions
    const dimensionChoices: MultiDimDimensionChoices = {}
    for (const [key, value] of searchParams.entries()) {
        if (key in dimensions) {
            dimensionChoices[key] = value
        }
    }
    return dimensionChoices
}

/**
 * The choices to request when changing a multi-dim's selection, given the
 * user's previous choices: dimensions that don't apply to the current view
 * (`null`) get back the choice they had before, so e.g. switching from a
 * metric without a per capita variant back to one with it restores the
 * earlier per capita choice instead of resetting it.
 */
export function restorePreviousChoices(
    choices: MultiDimDimensionChoices,
    previousChoices: MultiDimDimensionChoices
): MultiDimDimensionChoices {
    return _.mapValues(choices, (choice, dimensionSlug) =>
        choice === null ? (previousChoices[dimensionSlug] ?? null) : choice
    )
}

/**
 * Updates the user's previous choices (see restorePreviousChoices) with a new
 * selection. Dimensions that don't apply to it keep their previous choice.
 */
export function updatePreviousChoices(
    previousChoices: MultiDimDimensionChoices,
    selectedChoices: MultiDimDimensionChoices
): MultiDimDimensionChoices {
    return {
        ...previousChoices,
        ...omitNotApplicableDimensions(selectedChoices),
    }
}

/**
 * Checks that the dimensions of a multi-dim's views are complete and
 * consistent, and returns a list of problems (empty if there are none):
 *
 * - Every view has a choice for every dimension and no other keys. The choice
 *   is one of the dimension's choices, or `null` if the dimension doesn't
 *   apply to the view.
 * - No two views have the same choices.
 * - Only the dimensions to the left of a dimension decide whether it applies:
 *   views with the same choices for all dimensions left of D either all have
 *   `D = null` or none of them do. Users can't pick `null`, so this is what
 *   makes views with `null` reachable (see filterToAvailableChoices), and it
 *   makes a URL that leaves out a dimension unambiguous.
 * - No dimension is `null` in every view.
 */
export function validateMultiDimViewDimensions(config: {
    dimensions: Dimension[]
    views: Pick<View<IndicatorsAfterPreProcessing>, "dimensions">[]
}): string[] {
    const viewChoices = config.views.map((view) => view.dimensions)
    const choiceErrors = findInvalidViewDimensionChoices(
        config.dimensions,
        viewChoices
    )
    // The remaining checks assume complete, valid views
    if (choiceErrors.length > 0) return choiceErrors

    const dimensionSlugs = config.dimensions.map((dimension) => dimension.slug)
    return [
        ...findDuplicateViewChoices(dimensionSlugs, viewChoices),
        ...findInconsistentNotApplicableDimensions(dimensionSlugs, viewChoices),
    ]
}

function choicesKey(
    choices: MultiDimDimensionChoices,
    slugs: string[]
): string {
    return JSON.stringify(slugs.map((slug) => choices[slug]))
}

function findInvalidViewDimensionChoices(
    dimensions: Dimension[],
    viewChoices: MultiDimDimensionChoices[]
): string[] {
    const errors: string[] = []
    const choiceSlugsByDimension = new Map(
        dimensions.map((dimension) => [
            dimension.slug,
            new Set(dimension.choices.map((choice) => choice.slug)),
        ])
    )

    for (const choices of viewChoices) {
        const label = JSON.stringify(choices)
        for (const key of Object.keys(choices)) {
            if (!choiceSlugsByDimension.has(key)) {
                errors.push(`View ${label} has unknown dimension "${key}".`)
            }
        }
        for (const [slug, validChoices] of choiceSlugsByDimension) {
            if (!(slug in choices)) {
                errors.push(
                    `View ${label} has no choice for dimension "${slug}". Use null if the dimension doesn't apply to the view.`
                )
                continue
            }
            const choice = choices[slug]
            if (choice !== null && !validChoices.has(choice)) {
                errors.push(
                    `View ${label} has unknown choice "${choice}" for dimension "${slug}".`
                )
            }
        }
    }
    return errors
}

function findDuplicateViewChoices(
    dimensionSlugs: string[],
    viewChoices: MultiDimDimensionChoices[]
): string[] {
    return Object.values(
        _.groupBy(viewChoices, (choices) => choicesKey(choices, dimensionSlugs))
    )
        .filter((group) => group.length > 1)
        .map(
            (group) =>
                `There is more than one view ${JSON.stringify(group[0])}.`
        )
}

function findInconsistentNotApplicableDimensions(
    dimensionSlugs: string[],
    viewChoices: MultiDimDimensionChoices[]
): string[] {
    if (viewChoices.length === 0) return []
    const errors: string[] = []

    dimensionSlugs.forEach((slug, index) => {
        if (viewChoices.every((choices) => choices[slug] === null)) {
            errors.push(
                `Dimension "${slug}" is null in every view. Remove it instead.`
            )
            return
        }
        const leftSlugs = dimensionSlugs.slice(0, index)
        const groupsByLeftChoices = _.groupBy(viewChoices, (choices) =>
            choicesKey(choices, leftSlugs)
        )
        for (const group of Object.values(groupsByLeftChoices)) {
            const hasNull = group.some((choices) => choices[slug] === null)
            const hasValue = group.some((choices) => choices[slug] !== null)
            if (hasNull && hasValue) {
                const leftChoices = _.pick(group[0], leftSlugs)
                const context =
                    leftSlugs.length > 0
                        ? `the views with ${JSON.stringify(leftChoices)}`
                        : "the views"
                errors.push(
                    `Dimension "${slug}" is null in only some of ${context}. ` +
                        `Whether a dimension applies must be decided by the dimensions to its left, ` +
                        `so move "${slug}" to the right of the dimensions that decide it.`
                )
            }
        }
    })
    return errors
}

/** The search params don't select an existing view of a multi-dim. */
export class MultiDimViewNotFoundError extends Error {}

/**
 * Resolve the view selected by a multi-dim URL's search params. Dimensions
 * missing from the URL are filled in the way the client does it (see
 * filterToAvailableChoices), so e.g. a URL from before a dimension was added
 * still resolves. Dimensions present in the URL must match a view exactly.
 */
export function searchParamsToMultiDimView(
    config: MultiDimDataPageConfigEnriched,
    searchParams: URLSearchParams
): ViewEnriched {
    const multiDimConfig = MultiDimDataPageConfig.fromObject(config)
    const urlChoices = extractMultiDimChoicesFromSearchParams(
        searchParams,
        multiDimConfig
    )
    const { selectedChoices } = multiDimConfig.filterToAvailableChoices(
        urlChoices,
        { mode: "fill-unspecified" }
    )
    const view = multiDimConfig.findViewByDimensions(selectedChoices)
    if (!view) {
        throw new MultiDimViewNotFoundError(
            `No view found for dimensions ${JSON.stringify(urlChoices)}`
        )
    }
    return view
}
