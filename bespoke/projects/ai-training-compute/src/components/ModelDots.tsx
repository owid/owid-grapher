import { AiModel, UNFOCUSED_OPACITY } from "../core/constants.js"
import { ModelMarks } from "../core/modelMarks.js"

/** Each model's dot, those outside a focused group faded */
export function ModelDots({
    focusedModels,
    unfocusedModels,
    marks,
}: {
    focusedModels: AiModel[]
    unfocusedModels: AiModel[]
    marks: ModelMarks
}) {
    const renderDots = (models: AiModel[]): React.ReactNode =>
        models.map((model) => (
            <circle
                key={`${model.model}-${model.date.getTime()}`}
                {...marks.getDotProps(model)}
            />
        ))

    return (
        <g clipPath="url(#compute-chart-plot-clip)">
            <g opacity={UNFOCUSED_OPACITY}>{renderDots(unfocusedModels)}</g>
            {renderDots(focusedModels)}
        </g>
    )
}
