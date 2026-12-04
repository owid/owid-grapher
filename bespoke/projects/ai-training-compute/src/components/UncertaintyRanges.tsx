import { memo } from "react"

import { AiModel, UNFOCUSED_OPACITY } from "../core/constants.js"
import { ModelMarks } from "../core/modelMarks.js"

/**
 * Opacity of the layer of other ranges while a dot is active. The layer fades
 * as a whole: stacked ranges fade as much as single ones
 */
const HOVER_MUTED_RANGES_OPACITY = 0.5

/**
 * Each model's uncertainty range, those outside a focused group faded, and
 * the dashed continuation of ranges cut off at the top. The active ranges are
 * drawn in full on top instead
 */
export function UncertaintyRanges({
    focusedModels,
    unfocusedModels,
    marks,
    activeModels,
}: {
    focusedModels: AiModel[]
    unfocusedModels: AiModel[]
    marks: ModelMarks
    /** The active models, which mute the other ranges */
    activeModels: ReadonlySet<AiModel>
}) {
    const renderRanges = (models: AiModel[]): React.ReactNode =>
        models.map((model) => (
            <ModelRange
                key={`range-${model.model}-${model.date.getTime()}`}
                model={model}
                marks={marks}
                isActive={activeModels.has(model)}
            />
        ))
    const renderRangeOverflows = (models: AiModel[]): React.ReactNode =>
        models.map((model) => (
            <ModelRangeOverflow
                key={`range-overflow-${model.model}-${model.date.getTime()}`}
                model={model}
                marks={marks}
                isActive={activeModels.has(model)}
            />
        ))

    return (
        <g opacity={activeModels.size > 0 ? HOVER_MUTED_RANGES_OPACITY : 1}>
            <g clipPath="url(#compute-chart-range-clip)">
                <g opacity={UNFOCUSED_OPACITY}>
                    {renderRanges(unfocusedModels)}
                </g>
                {renderRanges(focusedModels)}
            </g>
            <g opacity={UNFOCUSED_OPACITY}>
                {renderRangeOverflows(unfocusedModels)}
            </g>
            {renderRangeOverflows(focusedModels)}
        </g>
    )
}

interface ModelMarkProps {
    model: AiModel
    marks: ModelMarks
    isActive: boolean
}

const ModelRange = memo(function ModelRange({
    model,
    marks,
    isActive,
}: ModelMarkProps) {
    const rangeProps = isActive ? undefined : marks.getRangeProps(model, false)
    return rangeProps ? <rect {...rangeProps} /> : null
})

const ModelRangeOverflow = memo(function ModelRangeOverflow({
    model,
    marks,
    isActive,
}: ModelMarkProps) {
    const overflow = isActive ? undefined : marks.getRangeOverflow(model)
    return overflow ? <line {...overflow} /> : null
})
