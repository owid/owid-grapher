import { useContext, useEffect, useRef } from "react"
import {
    SliderOutput,
    SliderStateContext,
    SliderThumb,
} from "react-aria-components"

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
    // React Aria announces the thumb's value, which is an index into `times`, and can only format it
    // as a number; so screen readers would read "32" for 2022. Announce the time itself instead.
    const inputRef = useRef<HTMLInputElement>(null)
    const state = useContext(SliderStateContext)
    const time = state ? times[state.values[index]] : undefined
    useEffect(() => {
        if (inputRef.current && time !== undefined)
            inputRef.current.setAttribute("aria-valuetext", formatTime(time))
    })

    return (
        <SliderThumb
            index={index}
            inputRef={inputRef}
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
