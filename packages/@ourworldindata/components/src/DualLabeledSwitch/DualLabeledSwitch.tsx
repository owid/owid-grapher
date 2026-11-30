import * as React from "react"
import cx from "clsx"

interface DualLabeledSwitchProps {
    leftLabel: string
    rightLabel: string
    value: boolean
    onChange: (value: boolean) => void
    tracking?: string
    className?: string
}

export const DualLabeledSwitch = ({
    leftLabel,
    rightLabel,
    value,
    onChange,
    tracking,
    className,
}: DualLabeledSwitchProps): React.ReactElement => {
    const leftId = React.useId()
    const rightId = React.useId()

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
                    data-track-note={tracking}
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
