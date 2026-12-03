import { useState } from "react"
import cx from "clsx"
import { Slider, SliderTrack } from "react-aria-components"

import { Time } from "@ourworldindata/types"

import { TimeSliderEdgeButton } from "./TimeSliderEdgeButton.js"
import { TimeSliderThumb } from "./TimeSliderThumb.js"

export function TimeSlider({
    times,
    selectedTime,
    onChange,
    formatTime = (time: Time) => time.toString(),
    className,
    showEdgeLabels = true,
}: {
    times: Time[]
    selectedTime: Time
    onChange: (time: Time) => void
    formatTime?: (time: Time) => string
    className?: string
    showEdgeLabels?: boolean
}) {
    const [isHovering, setIsHovering] = useState(false)

    if (!times.length) return null

    const minTime = times[0]
    const maxTime = times[times.length - 1]

    const selectedIndex = times.indexOf(selectedTime)
    const value = selectedIndex === -1 ? 0 : selectedIndex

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
                    aria-label={`Set the time to ${formatTime(minTime)}`}
                    onClick={() => onChange(minTime)}
                />
            )}

            <Slider
                className="time-slider__control"
                minValue={0}
                maxValue={times.length - 1}
                step={1}
                value={value}
                onChange={(i: number) => onChange(times[i])}
                aria-label="Time"
            >
                <SliderTrack className="time-slider__track">
                    <TimeSliderThumb
                        index={0}
                        times={times}
                        formatTime={formatTime}
                        isActive={isHovering}
                    />
                </SliderTrack>
            </Slider>

            {showEdgeLabels && (
                <TimeSliderEdgeButton
                    time={maxTime}
                    formatTime={formatTime}
                    aria-label={`Set the time to ${formatTime(maxTime)}`}
                    onClick={() => onChange(maxTime)}
                />
            )}
        </div>
    )
}
