import { useId } from "react"
import cx from "clsx"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faCircleInfo } from "@fortawesome/free-solid-svg-icons"
import { Tippy } from "@ourworldindata/utils"
import { SwitchButton, SwitchField } from "react-aria-components"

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
        <SwitchField
            className={cx("dual-labeled-switch", className)}
            isSelected={value}
            onChange={onChange}
            aria-labelledby={`${leftId} ${rightId}`}
        >
            <span
                id={leftId}
                className={cx("dual-labeled-switch__label", {
                    "dual-labeled-switch__label--active": !value,
                })}
                onClick={() => onChange(false)}
            >
                {leftLabel}
            </span>
            <SwitchButton className="dual-labeled-switch__control">
                <div className="dual-labeled-switch__track">
                    <div className="dual-labeled-switch__knob" />
                </div>
            </SwitchButton>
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
        </SwitchField>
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
