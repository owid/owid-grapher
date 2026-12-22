import * as React from "react"
import { scaleLinear } from "d3-scale"
import { extent } from "d3-array"
import { Bounds, pointsToPath, roundForSvg } from "@ourworldindata/utils"
import { Time } from "@ourworldindata/types"
import { GRAPHER_DENIM } from "../color/ColorConstants"

const WIDTH = 75
const HEIGHT = 18
const DOT_RADIUS = 3

export function Sparkline({
    originalTimes,
    values,
    strokeStyle,
}: {
    originalTimes: Time[]
    values: number[]
    strokeStyle: "solid" | "dotted"
}): React.ReactElement | null {
    if (originalTimes.length <= 1) return null

    // add a little padding so the dots don't overflow
    const bounds = new Bounds(0, 0, WIDTH, HEIGHT).padWidth(DOT_RADIUS)

    const lastIndex = originalTimes.length - 1
    const minTime = originalTimes[0]
    const maxTime = originalTimes[lastIndex]

    // calculate x-scale
    const xScale = scaleLinear()
        .domain([minTime, maxTime])
        .range([bounds.left, bounds.right])

    // calculate y-scale
    const yDomain = extent(values) as [number, number]
    const yScale = scaleLinear()
        .domain(yDomain)
        .range([bounds.bottom, bounds.top])

    const path = pointsToPath(
        originalTimes.map((time, i) => ({
            x: xScale(time),
            y: yScale(values[i]),
        }))
    )

    const strokeDasharray = strokeStyle === "dotted" ? "2,3" : undefined

    return (
        <svg
            width={WIDTH}
            height={HEIGHT}
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            style={{ overflow: "visible" }}
        >
            <path
                d={path}
                stroke={GRAPHER_DENIM}
                fill="none"
                strokeWidth={1.5}
                strokeDasharray={strokeDasharray}
            />

            {[0, lastIndex].map((index) => (
                <circle
                    key={index}
                    cx={roundForSvg(xScale(originalTimes[index]))}
                    cy={roundForSvg(yScale(values[index]))}
                    r={DOT_RADIUS}
                    fill={GRAPHER_DENIM}
                />
            ))}
        </svg>
    )
}
