import { useRef, useState } from "react"
import cx from "clsx"
import * as R from "remeda"
import { useMove } from "react-aria"
import { Slider, SliderTrack } from "react-aria-components"

import { Time } from "@ourworldindata/types"

import { TimeSliderEdgeButton } from "./TimeSliderEdgeButton.js"
import { TimeSliderThumb } from "./TimeSliderThumb.js"

export type TimeRange = [Time, Time]

/** Two-thumb version of TimeSlider; dragging the span between the thumbs moves both */
export function TimeRangeSlider({
    times,
    selectedTimeRange,
    onChange,
    formatTime = (time: Time) => time.toString(),
    className,
    showEdgeLabels = true,
}: {
    times: Time[]
    selectedTimeRange: TimeRange
    onChange: (timeRange: TimeRange) => void
    formatTime?: (time: Time) => string
    className?: string
    showEdgeLabels?: boolean
}) {
    const [isHovering, setIsHovering] = useState(false)
    const [isDraggingSpan, setIsDraggingSpan] = useState(false)
    const spanRef = useRef<HTMLDivElement>(null)

    const maxIndex = times.length - 1
    const indexOf = (time: Time, fallback: number): number => {
        const index = times.indexOf(time)
        return index === -1 ? fallback : index
    }
    const startIndex = indexOf(selectedTimeRange[0], 0)
    const endIndex = indexOf(selectedTimeRange[1], maxIndex)

    const onChangeIndices = ([start, end]: [number, number]): void =>
        onChange([times[start], times[end]])

    const spanDrag = useRef({
        startIndices: [startIndex, endIndex] as [number, number],
        deltaPx: 0,
        pxPerStep: 0,
        shiftSteps: 0,
    })
    const { moveProps } = useMove({
        onMoveStart() {
            const trackWidth =
                spanRef.current?.parentElement?.getBoundingClientRect()
                    .width ?? 0
            spanDrag.current = {
                startIndices: [startIndex, endIndex] as [number, number],
                deltaPx: 0,
                pxPerStep: maxIndex > 0 ? trackWidth / maxIndex : 0,
                shiftSteps: 0,
            }
            setIsDraggingSpan(true)
        },
        onMove({ deltaX }) {
            const drag = spanDrag.current
            if (drag.pxPerStep === 0) return
            drag.deltaPx += deltaX
            const [start, end] = drag.startIndices
            const shift = R.clamp(Math.round(drag.deltaPx / drag.pxPerStep), {
                min: -start,
                max: maxIndex - end,
            })
            if (shift === drag.shiftSteps) return
            drag.shiftSteps = shift
            onChangeIndices([start + shift, end + shift])
        },
        onMoveEnd() {
            setIsDraggingSpan(false)
        },
    })

    if (times.length < 2) return null

    const minTime = times[0]
    const maxTime = times[maxIndex]
    const isActive = isHovering || isDraggingSpan

    const onSliderChange = (values: number | number[]): void => {
        if (!Array.isArray(values)) return
        const [start, end] = values
        // Keep the thumbs a step apart, moving whichever one is being dragged
        if (start === end) {
            if (start !== startIndex)
                onChangeIndices([Math.max(0, end - 1), end])
            else onChangeIndices([start, Math.min(maxIndex, start + 1)])
            return
        }
        onChangeIndices([start, end])
    }

    return (
        <div
            className={cx("time-slider", className)}
            onMouseEnter={() => setIsHovering(true)}
            onMouseLeave={() => setIsHovering(false)}
        >
            {showEdgeLabels && (
                <TimeSliderEdgeButton
                    time={minTime}
                    formatTime={formatTime}
                    aria-label={`Set the start time to ${formatTime(minTime)}`}
                    onClick={() => onChangeIndices([0, endIndex])}
                />
            )}

            <Slider
                className="time-slider__control"
                minValue={0}
                maxValue={maxIndex}
                step={1}
                value={[startIndex, endIndex]}
                onChange={onSliderChange}
                aria-label="Time range"
            >
                <SliderTrack className="time-slider__track">
                    {({ state }) => (
                        <>
                            <div
                                ref={spanRef}
                                {...moveProps}
                                className="time-slider__span"
                                data-dragging={isDraggingSpan || undefined}
                                style={{
                                    left: `${state.getThumbPercent(0) * 100}%`,
                                    width: `${(state.getThumbPercent(1) - state.getThumbPercent(0)) * 100}%`,
                                }}
                            />
                            <TimeSliderThumb
                                index={0}
                                times={times}
                                formatTime={formatTime}
                                isActive={isActive}
                                aria-label="Start time"
                            />
                            <TimeSliderThumb
                                index={1}
                                times={times}
                                formatTime={formatTime}
                                isActive={isActive}
                                aria-label="End time"
                            />
                        </>
                    )}
                </SliderTrack>
            </Slider>

            {showEdgeLabels && (
                <TimeSliderEdgeButton
                    time={maxTime}
                    formatTime={formatTime}
                    aria-label={`Set the end time to ${formatTime(maxTime)}`}
                    onClick={() => onChangeIndices([startIndex, maxIndex])}
                />
            )}
        </div>
    )
}
