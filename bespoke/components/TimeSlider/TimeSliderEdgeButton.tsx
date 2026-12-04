/** Button at either end of a time slider */
export function TimeSliderEdgeButton({
    label,
    "aria-label": ariaLabel,
    onClick,
}: {
    label: string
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
            {label}
        </button>
    )
}
