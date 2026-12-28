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
 * Pure transition for switching multi-dim views while remembering choices
 * hidden by not-applicable (`null`) dimensions:
 * - `currentChoices` (the selection we are leaving) is folded into
 *   `previousChoices` first, so choices from URL hydration, browser
 *   navigation, or partial requests (e.g. guided chart links) are remembered
 *   even if the transition hides them.
 * - `null` entries in `requested` are restored from those remembered choices.
 * - The resolved `selectedChoices` update `previousChoices` for later switches
 *   (dimensions that resolve to `null` keep their remembered choice).
 */
export function resolveMultiDimTransition({
    config,
    previousChoices,
    currentChoices,
    requested,
}: {
    config: MultiDimDataPageConfig
    previousChoices: MultiDimDimensionChoices
    currentChoices?: MultiDimDimensionChoices | null
    requested: MultiDimDimensionChoices
}): {
    selectedChoices: MultiDimDimensionChoices
    previousChoices: MultiDimDimensionChoices
} {
    const mergedPrevious = currentChoices
        ? updatePreviousChoices(previousChoices, currentChoices)
        : previousChoices
    const { selectedChoices } = config.filterToAvailableChoices(
        restorePreviousChoices(requested, mergedPrevious)
    )
    return {
        selectedChoices,
        previousChoices: updatePreviousChoices(mergedPrevious, selectedChoices),
    }
}

/**
 * Returns an event-handler callback that resolves requested dimension choices
 * against `config` while remembering choices hidden by not-applicable (`null`)
 * dimensions. Pass the current resolved settings (`currentChoices`) at the
 * moment of transition so choices from URL hydration or browser navigation are
 * captured without needing an effect.
 */
export function useResolveMultiDimChoices(
    config: MultiDimDataPageConfig
): (
    requested: MultiDimDimensionChoices,
    currentChoices?: MultiDimDimensionChoices | null
) => MultiDimDimensionChoices {
    const previousChoicesRef = useRef<MultiDimDimensionChoices>({})
    return useCallback(
        (requested, currentChoices) => {
            const next = resolveMultiDimTransition({
                config,
                previousChoices: previousChoicesRef.current,
                currentChoices,
                requested,
            })
            previousChoicesRef.current = next.previousChoices
            return next.selectedChoices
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
