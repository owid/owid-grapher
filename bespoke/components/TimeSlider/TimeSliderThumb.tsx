import { SliderOutput, SliderThumb } from "react-aria-components"

import { Time } from "@ourworldindata/types"

/** Thumb of a time slider, with its time in a tooltip while active */
export function TimeSliderThumb({
    index,
    times,
    formatTime,
    isActive,
    "aria-label": ariaLabel,
}: {
    index: number
    times: Time[]
    formatTime: (time: Time) => string
    isActive: boolean
    "aria-label"?: string
}) {
    return (
        <SliderThumb
            index={index}
            aria-label={ariaLabel}
            className="time-slider__thumb"
            data-active={isActive || undefined}
        >
            <div className="time-slider__knob" />
            {isActive && (
                <SliderOutput className="time-slider__tooltip">
                    {({ state }) => formatTime(times[state.values[index]])}
                </SliderOutput>
            )}
        </SliderThumb>
    )
}
