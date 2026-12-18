import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faInfoCircle } from "@fortawesome/free-solid-svg-icons"

import { GrapherTooltipAnchor } from "@ourworldindata/types"
import { TooltipFooterIcon } from "@ourworldindata/grapher/src/tooltip/TooltipProps.js"
import { TooltipCard } from "@ourworldindata/grapher/src/tooltip/TooltipCard.js"
import { TooltipValue } from "@ourworldindata/grapher/src/tooltip/TooltipContents.js"

import { GRAY_80 } from "@ourworldindata/grapher/src/color/ColorConstants.js"

import { AiModel, ColorBy } from "../core/constants.js"
import { formatFlopInWords, formatScientific } from "../core/formatFlop.js"
import { COLOR_SCHEMES } from "../core/colorSchemes.js"
import { LANDMARKS } from "../core/landmarks.js"
import { CONFIDENCE_FACTORS, getComputeRange } from "../core/uncertainty.js"

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
})

/** A multiple with one decimal below 10, as a whole number above */
function formatMultiple(multiple: number): string {
    return multiple.toLocaleString("en-US", {
        maximumFractionDigits: multiple < 10 ? 1 : 0,
    })
}

export function ComputeTooltip({
    model,
    position,
    containerBounds,
    isPinned,
    colorBy,
    isRangeRevealed,
    rangeTopMultiple,
}: {
    model: AiModel
    position: { x: number; y: number }
    containerBounds?: { width: number; height: number }
    isPinned: boolean
    colorBy: ColorBy
    /** Whether a click has drawn the range in full */
    isRangeRevealed: boolean
    /** The range's upper bound over the y axis's top value, if it runs past the plot on a linear scale */
    rangeTopMultiple?: number
}) {
    const range = getComputeRange(model)
    const landmark = LANDMARKS[model.model]
    const reportingGroup = COLOR_SCHEMES.reporting.groups.find(
        (group) => group.name === model.reporting
    )
    const name = landmark?.displayName ?? model.model
    const hasNamedDeveloper =
        model.developer !== undefined && model.developer !== "Other"
    return (
        <TooltipCard
            id="ai-training-compute-tooltip"
            x={position.x}
            y={position.y}
            offsetX={12}
            offsetY={12}
            title={name}
            titleAnnotation={
                hasNamedDeveloper ? `by ${model.developer}` : undefined
            }
            headerAside={
                <span className="compute-tooltip__date">
                    {DATE_FORMAT.format(model.date)}
                </span>
            }
            containerBounds={containerBounds}
            anchor={isPinned ? GrapherTooltipAnchor.Bottom : undefined}
            style={{ maxWidth: 320 }}
            footer={
                reportingGroup?.phrase
                    ? [
                          {
                              icon: TooltipFooterIcon.None,
                              text:
                                  colorBy === "reporting" ? (
                                      <>
                                          Compute was{" "}
                                          <span
                                              style={{
                                                  color: reportingGroup.color,
                                              }}
                                          >
                                              {reportingGroup.phrase}
                                          </span>
                                          .
                                      </>
                                  ) : (
                                      `Compute was ${reportingGroup.phrase}.`
                                  ),
                          },
                      ]
                    : undefined
            }
        >
            {landmark && (
                <p className="compute-tooltip__description">
                    {landmark.description}
                </p>
            )}
            <TooltipValue
                color={GRAY_80}
                label="Training computation"
                value={
                    <>
                        {formatFlopInWords(model.trainingComputeFlop)} FLOP{" "}
                        <span className="compute-tooltip__scientific">
                            ({formatScientific(model.trainingComputeFlop)})
                        </span>
                    </>
                }
            />
            {range && model.confidence && (
                <TooltipValue
                    color={GRAY_80}
                    label="90% uncertainty range"
                    value={
                        <>
                            {formatFlopInWords(range[0])} –{" "}
                            {formatFlopInWords(range[1])} FLOP
                            {rangeTopMultiple !== undefined && (
                                <>
                                    {" "}
                                    <FontAwesomeIcon
                                        className="compute-tooltip__info-icon"
                                        icon={faInfoCircle}
                                    />
                                </>
                            )}
                        </>
                    }
                    detail={`Epoch AI rates the estimate “${model.confidence.toLowerCase()}” (±${CONFIDENCE_FACTORS[model.confidence]}×)`}
                />
            )}
            {rangeTopMultiple !== undefined && (
                <p className="compute-tooltip__range-note">
                    <FontAwesomeIcon
                        className="compute-tooltip__info-icon"
                        icon={faInfoCircle}
                    />
                    The upper bound is {formatMultiple(rangeTopMultiple)}×
                    larger than the highest value on this chart.
                    {!isPinned &&
                        !isRangeRevealed &&
                        " Click to reveal the full range."}
                </p>
            )}
        </TooltipCard>
    )
}
