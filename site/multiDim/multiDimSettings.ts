import * as _ from "lodash-es"
import { useCallback, useMemo, useRef } from "react"

import { Dimension, MultiDimDimensionChoices } from "@ourworldindata/types"
import {
    MultiDimDataPageConfig,
    omitNotApplicableDimensions,
    restorePreviousChoices,
    updatePreviousChoices,
} from "@ourworldindata/utils"
import {
    DISABLED_CONTROL_REASON,
    NOT_APPLICABLE_REASON,
} from "./DisabledReasonTooltip.js"

/**
 * Hook that resolves partial settings to complete settings by filling in default values
 * for any missing dimensions. Dimensions that don't apply (`null`) stay `null`.
 */
export function useResolvedSettings(
    settings: MultiDimDimensionChoices,
    dimensions: MultiDimDataPageConfig["dimensions"]
): MultiDimDimensionChoices {
    return useMemo(
        () =>
            _.mapValues(dimensions, (dim) =>
                settings[dim.slug] !== undefined
                    ? settings[dim.slug]
                    : Object.values(dim.choices)[0].slug
            ),
        [settings, dimensions]
    )
}

/**
 * Returns a callback that resolves requested dimension choices against `config`
 * while remembering the user's previous choices, so a dimension that stops
 * applying (`null`) gets its earlier choice back once it applies again (see
 * restorePreviousChoices).
 */
export function useResolveMultiDimChoices(
    config: MultiDimDataPageConfig,
    initialSettings: MultiDimDimensionChoices
): (requested: MultiDimDimensionChoices) => MultiDimDimensionChoices {
    const previousChoicesRef = useRef<MultiDimDimensionChoices>(
        omitNotApplicableDimensions(initialSettings)
    )
    return useCallback(
        (requested) => {
            const { selectedChoices } = config.filterToAvailableChoices(
                restorePreviousChoices(requested, previousChoicesRef.current)
            )
            previousChoicesRef.current = updatePreviousChoices(
                previousChoicesRef.current,
                selectedChoices
            )
            return selectedChoices
        },
        [config]
    )
}

/**
 * Sets a view's dimension choices in query params: dimensions that don't
 * apply are removed, so a stale value can't linger in the URL.
 */
export function withDimensionChoices<Params extends Record<string, unknown>>(
    params: Params,
    choices: MultiDimDimensionChoices
): Record<string, string> {
    return {
        ...(_.omit(params, Object.keys(choices)) as Record<string, string>),
        ...omitNotApplicableDimensions(choices),
    }
}

export function getDisabledControlReason({
    dimension,
    isNotApplicable,
    isDisabled,
}: {
    dimension: Dimension
    isNotApplicable: boolean
    isDisabled: boolean
}): string | undefined {
    if (isNotApplicable) {
        return (
            dimension.presentation?.notApplicableDescription ||
            NOT_APPLICABLE_REASON
        )
    }
    return isDisabled ? DISABLED_CONTROL_REASON : undefined
}
