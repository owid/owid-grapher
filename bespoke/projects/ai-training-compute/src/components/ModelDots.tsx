import { memo } from "react"

import { AiModel, UNFOCUSED_OPACITY } from "../core/constants.js"
import { ModelMarks } from "../core/modelMarks.js"

/** Each model's dot, those outside a focused group faded */
export function ModelDots({
    focusedModels,
    unfocusedModels,
    marks,
    activeModels,
}: {
    focusedModels: AiModel[]
    unfocusedModels: AiModel[]
    marks: ModelMarks
    activeModels: ReadonlySet<AiModel>
}) {
    const renderDots = (models: AiModel[]): React.ReactNode =>
        models.map((model) => (
            <ModelDot
                key={`${model.model}-${model.date.getTime()}`}
                model={model}
                marks={marks}
                isActive={activeModels.has(model)}
            />
        ))

    return (
        <g clipPath="url(#compute-chart-plot-clip)">
            <g opacity={UNFOCUSED_OPACITY}>{renderDots(unfocusedModels)}</g>
            {renderDots(focusedModels)}
        </g>
    )
}

const ModelDot = memo(function ModelDot({
    model,
    marks,
    isActive,
}: {
    model: AiModel
    marks: ModelMarks
    isActive: boolean
}) {
    return <circle {...marks.getDotProps(model, isActive)} />
})
