import { useId } from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faCircleInfo } from "@fortawesome/free-solid-svg-icons"
import { Tippy } from "@ourworldindata/utils"

import { useTippyContainer } from "../../hooks/useTippyContainer.js"

/** On/off switch between two labels, the right one meaning on */
export function DualLabeledSwitch({
    leftLabel,
    rightLabel,
    value,
    onChange,
    tooltip,
    className,
}: {
    leftLabel: string
    rightLabel: string
    value: boolean
    onChange: (value: boolean) => void
    tooltip?: string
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
            {tooltip && <DualLabeledSwitchTooltip text={tooltip} />}
        </div>
    )
}

/** Info icon that explains the setting on hover */
function DualLabeledSwitchTooltip({
    text,
}: {
    text: string
}): React.ReactElement {
    const { ref, getTippyContainer } = useTippyContainer<HTMLSpanElement>()

    return (
        <Tippy content={text} placement="top" appendTo={getTippyContainer}>
            <span ref={ref} className="dual-labeled-switch__info-icon">
                <FontAwesomeIcon icon={faCircleInfo} size="sm" />
            </span>
        </Tippy>
    )
}
