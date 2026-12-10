import * as React from "react"
import * as R from "remeda"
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

function getMidpoint(a: Point, b: Point): Point {
    return {
        x: roundForSvg((a.x + b.x) / 2),
        y: roundForSvg((a.y + b.y) / 2),
    }
}

function toPoint(point: MultiColorPolylinePoint): Point {
    return {
        x: roundForSvg(point.x),
        y: roundForSvg(point.y),
    }
}

function isSamePoint(a: Point, b: Point): boolean {
    return a.x === b.x && a.y === b.y
}

export function getSegmentsFromPoints(
    points: MultiColorPolylinePoint[]
): Segment[] {
    const segments: Segment[] = []
    for (const currentPoint of points) {
        const currentSegment = R.last(segments)
        const point = toPoint(currentPoint)
        if (currentSegment === undefined) {
            segments.push({
                points: [point],
                color: currentPoint.color,
            })
        } else if (currentSegment.color === currentPoint.color) {
            // Skip consecutive duplicate points to keep the SVG smaller and speed up DOM rendering
            const lastPoint = R.last(currentSegment.points)!
            if (!isSamePoint(lastPoint, point)) {
                currentSegment.points.push(point)
            }
        } else {
            const midPoint = getMidpoint(R.last(currentSegment.points)!, point)
            currentSegment.points.push(midPoint)
            segments.push({
                points: [midPoint, point],
                color: currentPoint.color,
            })
        }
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
