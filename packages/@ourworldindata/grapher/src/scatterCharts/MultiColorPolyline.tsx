import * as React from "react"
import { computed, makeObservable } from "mobx"
import { observer } from "mobx-react"
import { roundForSvg } from "@ourworldindata/utils"

interface MultiColorPolylinePoint {
    x: number
    y: number
    color: string
}

interface Point {
    x: number
    y: number
}

interface Segment {
    points: Point[]
    color: string
}

export function getSegmentsFromPoints(
    points: MultiColorPolylinePoint[]
): Segment[] {
    if (points.length === 0) return []

    const first = points[0]
    let lastX = roundForSvg(first.x)
    let lastY = roundForSvg(first.y)
    let currentSegment: Segment = {
        points: [{ x: lastX, y: lastY }],
        color: first.color,
    }
    const segments: Segment[] = [currentSegment]

    for (let i = 1; i < points.length; i++) {
        const currentPoint = points[i]
        const x = roundForSvg(currentPoint.x)
        const y = roundForSvg(currentPoint.y)

        if (currentSegment.color === currentPoint.color) {
            // Skip consecutive duplicate points to keep the SVG smaller and speed up DOM rendering
            if (x === lastX && y === lastY) continue
            currentSegment.points.push({ x, y })
        } else {
            const midPoint: Point = {
                x: roundForSvg((lastX + x) / 2),
                y: roundForSvg((lastY + y) / 2),
            }
            currentSegment.points.push(midPoint)
            currentSegment = {
                points: [midPoint, { x, y }],
                color: currentPoint.color,
            }
            segments.push(currentSegment)
        }

        lastX = x
        lastY = y
    }

    return segments
}

function toSvgPoints(points: Point[]): string {
    return points.map((p) => `${p.x},${p.y}`).join(" ")
}

type MultiColorPolylineProps = Omit<
    React.SVGProps<SVGPolylineElement>,
    "fill" | "stroke" | "points" | "strokeLinecap"
> & {
    points: MultiColorPolylinePoint[]
}

// The current approach constructs multiple polylines and joins them together at midpoints.
// Joining at midpoints allows clean miter joints, since we're joining two lines at an identical
// angle.
//
// The benefit of this approach is that it generalises to work in most cases. Where it breaks:
// - When a color transition happening at a midpoint is misleading.
// - stroke-dasharray isn't handled well because the pattern restarts on every new line. This could
//   be improved by specifying a `stroke-dashoffset` automatically.
//   We can approximate the line length pretty well without rendering:
//   https://observablehq.com/@danielgavrilov/does-gettotallength-of-polyline-path-equal-the-sum-of-coord
//
// Alternative approaches considered:
// - Single line, color by gradient: this works if the line is monotonically increasing in one axis
//   (X or Y), but otherwise doesn't (a spiral for example doesn't work).
// - Compute meter joints ourselves (https://bl.ocks.org/mbostock/4163057): this results in the most
//   accurate output, but is most complex & slow.
//
@observer
export class MultiColorPolyline extends React.Component<MultiColorPolylineProps> {
    constructor(props: MultiColorPolylineProps) {
        super(props)
        makeObservable(this)
    }

    @computed get segments(): Segment[] {
        return getSegmentsFromPoints(this.props.points)
    }

    override render(): React.ReactElement {
        const { markerStart, markerMid, markerEnd, ...polylineProps } =
            this.props
        return (
            <g id={this.props.id}>
                {this.segments.map((group, index) => (
                    <polyline
                        {...polylineProps}
                        key={index}
                        points={toSvgPoints(group.points)}
                        stroke={group.color}
                        fill="none"
                        strokeLinecap="butt" // `butt` allows us to have clean miter joints
                        markerStart={index === 0 ? markerStart : undefined}
                        markerMid={markerMid}
                        markerEnd={
                            index === this.segments.length - 1
                                ? markerEnd
                                : undefined
                        }
                    />
                ))}
            </g>
        )
    }
}
