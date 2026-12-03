import { Time } from "@ourworldindata/types"

/** Button at either end of a time slider, labeled with its time */
export function TimeSliderEdgeButton({
    time,
    formatTime,
    "aria-label": ariaLabel,
    onClick,
}: {
    time: Time
    formatTime: (time: Time) => string
    "aria-label": string
    onClick: () => void
}) {
    return (
        <button
            className="time-slider__edge-button"
            type="button"
            aria-label={ariaLabel}
            onClick={onClick}
        >
            {formatTime(time)}
        </button>
    )
}
