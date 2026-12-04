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
    isMuted,
}: {
    focusedModels: AiModel[]
    unfocusedModels: AiModel[]
    marks: ModelMarks
    /** Whether a dot is active, which mutes the other ranges */
    isMuted: boolean
}) {
    const renderRanges = (models: AiModel[]): React.ReactNode =>
        models.map((model) => {
            const rangeProps = marks.getRangeProps(model)
            if (!rangeProps || marks.isActive(model)) return null
            return (
                <rect
                    key={`range-${model.model}-${model.date.getTime()}`}
                    {...rangeProps}
                />
            )
        })
    const renderRangeOverflows = (models: AiModel[]): React.ReactNode =>
        models.map((model) => {
            const overflow = marks.getRangeOverflow(model)
            if (!overflow || marks.isActive(model)) return null
            return (
                <line
                    key={`range-overflow-${model.model}-${model.date.getTime()}`}
                    {...overflow}
                />
            )
        })

    return (
        <g opacity={isMuted ? HOVER_MUTED_RANGES_OPACITY : 1}>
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
