import type { SpeciesRow } from "../core/speciesTableHelpers.js"
import type { TrendClass } from "../core/populationHelpers.js"
import { TREND_COLORS } from "../core/constants.js"
import { layoutTrendShareBar } from "./trendShareBarHelpers.js"

const TREND_SHARE_BAR_WIDTH_PX = 162

const TREND_SUMMARY_NAMES: Record<TrendClass, string> = {
    declining: "declining",
    littleChange: "little change",
    increasing: "increasing",
}

export function TrendShareBar({
    counts,
}: {
    counts: Pick<SpeciesRow, "declining" | "littleChange" | "increasing">
}): React.ReactElement {
    const segments = layoutTrendShareBar(counts, TREND_SHARE_BAR_WIDTH_PX)
    const summary = segments
        .map(
            ({ trend, shareText }) =>
                `${shareText} ${TREND_SUMMARY_NAMES[trend]}`
        )
        .join(", ")
    return (
        <>
            <span className="sr-only">{summary}</span>
            <div
                className="trend-share-bar"
                style={{ width: TREND_SHARE_BAR_WIDTH_PX }}
                aria-hidden="true"
            >
                {segments.map(({ trend, widthPx, shareText, labelSide }) => (
                    <div
                        key={trend}
                        className={`trend-share-bar__segment trend-share-bar__segment--${trend}`}
                        style={{
                            width: widthPx,
                            background: TREND_COLORS[trend],
                        }}
                    >
                        {labelSide && (
                            <span
                                className={`trend-share-bar__label trend-share-bar__label--${labelSide}`}
                            >
                                {shareText}
                            </span>
                        )}
                    </div>
                ))}
            </div>
        </>
    )
}
