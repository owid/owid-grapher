import { useId } from "react"
import cx from "clsx"

/** On/off switch between two labels, the right one meaning on */
export function DualLabeledSwitch({
    leftLabel,
    rightLabel,
    value,
    onChange,
    className,
}: {
    leftLabel: string
    rightLabel: string
    value: boolean
    onChange: (value: boolean) => void
    className?: string
}): React.ReactElement {
    const leftId = useId()
    const rightId = useId()

    return (
        <div className={cx("dual-labeled-switch", className)}>
            <span
                id={leftId}
                className={cx("dual-labeled-switch__label", {
                    "dual-labeled-switch__label--active": !value,
                })}
                onClick={() => onChange(false)}
            >
                {leftLabel}
            </span>
            <label className="dual-labeled-switch__control">
                <input
                    type="checkbox"
                    role="switch"
                    checked={value}
                    onChange={() => onChange(!value)}
                    aria-labelledby={`${leftId} ${rightId}`}
                />
                <div className="dual-labeled-switch__track">
                    <div className="dual-labeled-switch__knob" />
                </div>
            </label>
            <span
                id={rightId}
                className={cx("dual-labeled-switch__label", {
                    "dual-labeled-switch__label--active": value,
                })}
                onClick={() => onChange(true)}
            >
                {rightLabel}
            </span>
        </div>
    )
}
