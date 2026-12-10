import { Fragment, memo } from "react"
import type { ScaleLogarithmic } from "d3-scale"

import { GRAPHER_DARK_TEXT } from "@ourworldindata/grapher/src/color/ColorConstants.js"
import {
    GRAPHER_AREA_OPACITY_DEFAULT,
    GRAPHER_AREA_OPACITY_HIGHLIGHTED,
} from "@ourworldindata/grapher/src/core/GrapherConstants.js"
import { darkenColorForText } from "@ourworldindata/grapher/src/color/ColorUtils.js"

import type { ChartSeries } from "../../core/chartModel.js"
import type { CurveLabelLayout } from "../../core/curveLabels.js"

export const COUNTRY_LABEL_FONT_WEIGHT = 700
/** Series and labels other than the hovered entity's */
export const DIMMED_OPACITY = 0.3
/** A country's area in the compare-countries view (under its full-strength outline) */
const COUNTRY_AREA_OPACITY = 0.5

/** A country area's outline along the bottom, thinner than along its curve */
const COUNTRY_BOTTOM_WIDTH = 0.75
const COUNTRY_BOTTOM_WIDTH_HIGHLIGHTED = 1

/** Gradient stops per fade: enough for the curve to look smooth */
const FADE_STEPS = 12
/** Where a fade starts, the tail is already this faded */
const FADE_START_OPACITY = 0.9
/** Where it ends, and on to the chart's edge, the tail is this faint */
const FADE_END_OPACITY = 0.2

/**
 * A fade's gradient stops from `inner` to `outer`: the tail steps down to
 * FADE_START_OPACITY right at `inner`, then falls fast at first, with the
 * cube of what's left, (1 - d)³, to FADE_END_OPACITY at `outer`
 */
function fadeStops(
    inner: number,
    outer: number
): { x: number; opacity: number }[] {
    return Array.from({ length: FADE_STEPS + 1 }, (_, i) => {
        const d = i / FADE_STEPS
        return {
            x: inner + d * (outer - inner),
            opacity:
                FADE_END_OPACITY +
                (FADE_START_OPACITY - FADE_END_OPACITY) * (1 - d) ** 3,
        }
    })
}

/**
 * The series' areas, each a path carrying its key for the delegated hover
 * handlers. Memoised: its props only change with the model, the size or the
 * hovered entity, so pointer moves don't redraw the paths.
 */
export const AreaLayer = memo(function AreaLayer({
    series,
    paths,
    topPaths,
    isStacked,
    highlightedKeys,
    xScale,
    plotTop,
    plotBottom,
    maskIdBase,
}: {
    series: ChartSeries[]
    paths: string[]
    /** Stacked: each band's top edge, drawn as its border (computeTopLinePaths) */
    topPaths: string[]
    isStacked: boolean
    highlightedKeys: Set<string> | undefined
    xScale: ScaleLogarithmic<number, number>
    plotTop: number
    plotBottom: number
    /** Unique in the document; the tail fades' masks are named from it */
    maskIdBase: string
}): React.ReactElement {
    // A long tail fades out towards the edge: the curve is drawn through a
    // mask that goes from opaque at the fade's inner end to clear at its outer
    // end (see tails.ts), quickly at first (fadeStops)
    const [x0, x1] = xScale.range()
    const fadeMasks = new Map(
        x1 <= x0
            ? []
            : series.flatMap((s, i) => {
                  const { left, right } = s.fades ?? {}
                  if (!left && !right) return []
                  const stops: { x: number; opacity: number }[] = [
                      { x: x0, opacity: left ? FADE_END_OPACITY : 1 },
                      // A stop at full opacity on the fade's start too, so the
                      // step down happens right there, not across the curve
                      ...(left
                          ? [
                                ...fadeStops(
                                    xScale(left.to),
                                    xScale(left.from)
                                ).reverse(),
                                { x: xScale(left.to), opacity: 1 },
                            ]
                          : []),
                      ...(right
                          ? [
                                { x: xScale(right.to), opacity: 1 },
                                ...fadeStops(
                                    xScale(right.to),
                                    xScale(right.from)
                                ),
                            ]
                          : []),
                      { x: x1, opacity: right ? FADE_END_OPACITY : 1 },
                  ]
                  return [[i, { id: `${maskIdBase}-${i}`, stops }]]
              })
    )
    return (
        <>
            {fadeMasks.size > 0 && (
                <defs>
                    {[...fadeMasks.values()].map(({ id, stops }) => (
                        <Fragment key={id}>
                            <linearGradient
                                id={`${id}-gradient`}
                                gradientUnits="userSpaceOnUse"
                                x1={x0}
                                x2={x1}
                                y1={0}
                                y2={0}
                            >
                                {stops.map((stop, j) => (
                                    <stop
                                        key={j}
                                        offset={(stop.x - x0) / (x1 - x0)}
                                        stopColor="white"
                                        stopOpacity={stop.opacity}
                                    />
                                ))}
                            </linearGradient>
                            <mask id={id} maskUnits="userSpaceOnUse">
                                <rect
                                    x={x0 - 4}
                                    y={plotTop - 4}
                                    width={x1 - x0 + 8}
                                    height={plotBottom - plotTop + 8}
                                    fill={`url(#${id}-gradient)`}
                                />
                            </mask>
                        </Fragment>
                    ))}
                </defs>
            )}
            {series.map((s, i) => {
                const isHighlighted = highlightedKeys?.has(s.key) ?? false
                const isDimmed = highlightedKeys !== undefined && !isHighlighted
                const maskId = fadeMasks.get(i)?.id
                // Stacked bands as in Grapher's stacked area charts: the fill a
                // little translucent, and the band's top edge drawn in its own
                // colour at full strength as the border. Country curves overlap,
                // so they're more see-through, each outlined in its colour: the
                // curve, and more thinly the line along the bottom. A
                // highlighted country shows its whole outline at full
                // strength, out to the ends of its faded tails
                const showsFullOutline =
                    !isStacked && isHighlighted && maskId !== undefined
                return (
                    <Fragment key={s.key}>
                        <g
                            mask={maskId ? `url(#${maskId})` : undefined}
                            opacity={isDimmed ? DIMMED_OPACITY : 1}
                        >
                            <path
                                data-key={s.key}
                                d={paths[i]}
                                fill={s.color}
                                fillOpacity={
                                    isStacked
                                        ? isHighlighted
                                            ? GRAPHER_AREA_OPACITY_HIGHLIGHTED
                                            : GRAPHER_AREA_OPACITY_DEFAULT
                                        : COUNTRY_AREA_OPACITY
                                }
                                stroke={isStacked ? "none" : s.color}
                                strokeWidth={
                                    isHighlighted
                                        ? COUNTRY_BOTTOM_WIDTH_HIGHLIGHTED
                                        : COUNTRY_BOTTOM_WIDTH
                                }
                                strokeLinejoin="round"
                            />
                            <path
                                d={topPaths[i]}
                                fill="none"
                                stroke={s.color}
                                strokeWidth={
                                    isStacked
                                        ? isHighlighted
                                            ? 1.5
                                            : 1
                                        : isHighlighted
                                          ? 2.5
                                          : 1.5
                                }
                                strokeLinejoin="round"
                                pointerEvents="none"
                            />
                        </g>
                        {showsFullOutline && (
                            <g
                                fill="none"
                                stroke={s.color}
                                strokeLinejoin="round"
                                pointerEvents="none"
                            >
                                <path
                                    d={paths[i]}
                                    strokeWidth={
                                        COUNTRY_BOTTOM_WIDTH_HIGHLIGHTED
                                    }
                                />
                                <path d={topPaths[i]} strokeWidth={2.5} />
                            </g>
                        )}
                    </Fragment>
                )
            })}
        </>
    )
})

/**
 * The country names above their curves, in the curves' colours. Memoised
 * like AreaLayer, so pointer moves don't redraw them.
 */
export const CountryLabelLayer = memo(function CountryLabelLayer({
    labels,
    colors,
    fontSize,
    highlightedKeys,
}: {
    labels: CurveLabelLayout["labels"]
    colors: Map<string, string>
    fontSize: number
    highlightedKeys: Set<string> | undefined
}): React.ReactElement {
    return (
        <>
            {labels.map((label) => {
                const color = colors.get(label.key) ?? GRAPHER_DARK_TEXT
                const isDimmed =
                    highlightedKeys !== undefined &&
                    !highlightedKeys.has(label.key)
                return (
                    <text
                        key={label.key}
                        data-key={label.key}
                        className="income-distribution-chart__country-label"
                        x={label.x}
                        y={label.y}
                        // The box's bottom is the text's descent line
                        dy="-0.25em"
                        textAnchor="middle"
                        fontSize={fontSize}
                        fontWeight={COUNTRY_LABEL_FONT_WEIGHT}
                        fill={darkenColorForText(color)}
                        opacity={isDimmed ? DIMMED_OPACITY : 1}
                    >
                        {label.key}
                    </text>
                )
            })}
        </>
    )
})

/** The series a delegated pointer event landed on, from the path's or label's data attribute */
export function seriesKeyOf(target: EventTarget): string | null {
    if (!(target instanceof Element)) return null
    return target.getAttribute("data-key")
}
