import { useLayoutEffect, useState } from "react"
import { faArrowUp } from "@fortawesome/free-solid-svg-icons"

import { GRAY_70 } from "@ourworldindata/grapher/src/color/ColorConstants.js"
import type { Point } from "@ourworldindata/utils"

import {
    ARROW_WIDTH_PX,
    formatMarkerCount,
    getArrowAngleDegrees,
    isArrowAfterCount,
    MARKER_FONT,
    MARKER_HEIGHT_PX,
    placeOffscreenMarkers,
    type OffscreenMarker,
    type Rect,
} from "./offscreenMarkerHelpers.js"

const CONTROLS_SELECTOR =
    ".living-planet-index-search, .world-map-zoom-controls__zoom, .world-map-zoom-controls__reset"
const ARROW_ICON_SIZE_PX = 10
const [ARROW_ICON_WIDTH, ARROW_ICON_HEIGHT, , , ARROW_ICON_PATH_DATA] =
    faArrowUp.icon
const ARROW_ICON_PATH = [ARROW_ICON_PATH_DATA].flat().join(" ")
const ARROW_ICON_SCALE = ARROW_ICON_SIZE_PX / ARROW_ICON_HEIGHT
/** The icon points up, the angles count from pointing right */
const ARROW_ICON_ANGLE_DEGREES = -90

export function OffscreenMarkers({
    dots,
    width,
    height,
    containerRef,
}: {
    dots: readonly Point[]
    width: number
    height: number
    containerRef: React.RefObject<HTMLElement | null>
}): React.ReactElement | null {
    const [markers, setMarkers] = useState<readonly OffscreenMarker[]>([])
    useLayoutEffect(() => {
        setMarkers(
            placeOffscreenMarkers({
                dots,
                size: { width, height },
                controlRects: measureControlRects(containerRef.current),
            })
        )
    }, [containerRef, dots, width, height])

    if (markers.length === 0) return null

    return (
        <svg
            className="living-planet-index-map__offscreen-markers"
            width={width}
            height={height}
            aria-hidden
        >
            {markers.map((marker) => (
                <OffscreenMarkerLabel key={marker.direction} marker={marker} />
            ))}
        </svg>
    )
}

function OffscreenMarkerLabel({
    marker,
}: {
    marker: OffscreenMarker
}): React.ReactElement {
    const { direction, centerX, centerY, widthPx } = marker
    const label = formatMarkerCount(marker.count)
    const textWidthPx = widthPx - ARROW_WIDTH_PX
    const textOffsetPx = isArrowAfterCount(direction) ? 0 : ARROW_WIDTH_PX
    const arrowCenterXPx = isArrowAfterCount(direction)
        ? textWidthPx + ARROW_WIDTH_PX / 2
        : ARROW_WIDTH_PX / 2
    const arrowTransform = `translate(${arrowCenterXPx} ${MARKER_HEIGHT_PX / 2}) rotate(${getArrowAngleDegrees(direction) - ARROW_ICON_ANGLE_DEGREES}) scale(${ARROW_ICON_SCALE}) translate(${-ARROW_ICON_WIDTH / 2} ${-ARROW_ICON_HEIGHT / 2})`

    return (
        <g
            transform={`translate(${centerX - widthPx / 2} ${centerY - MARKER_HEIGHT_PX / 2})`}
        >
            <text
                x={textOffsetPx}
                y={MARKER_HEIGHT_PX / 2}
                dy="0.35em"
                fontSize={MARKER_FONT.fontSize}
                fontWeight={MARKER_FONT.fontWeight}
                fill={GRAY_70}
            >
                {label}
            </text>
            <g transform={arrowTransform}>
                <path d={ARROW_ICON_PATH} fill={GRAY_70} />
            </g>
        </g>
    )
}

function measureControlRects(container: HTMLElement | null): Rect[] {
    if (!container?.parentElement) return []
    const origin = container.getBoundingClientRect()
    return [...container.parentElement.querySelectorAll(CONTROLS_SELECTOR)].map(
        (element) => {
            const rect = element.getBoundingClientRect()
            return {
                left: rect.left - origin.left,
                top: rect.top - origin.top,
                right: rect.right - origin.left,
                bottom: rect.bottom - origin.top,
            }
        }
    )
}
