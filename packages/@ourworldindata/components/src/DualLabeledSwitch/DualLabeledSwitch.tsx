import * as React from "react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faInfoCircle } from "@fortawesome/free-solid-svg-icons"
import cx from "clsx"
import { SwitchButton, SwitchField } from "react-aria-components"
import type { Props as TippyProps } from "tippy.js"
import { Tippy } from "@ourworldindata/utils"
import type { TrackNote } from "@ourworldindata/types"

interface DualLabeledSwitchProps {
    leftLabel: string
    rightLabel: string
    value: boolean
    onChange: (value: boolean) => void
    tooltip?: string
    tooltipTheme?: string
    tooltipAppendTo?: TippyProps["appendTo"]
    tracking?: TrackNote
    className?: string
}

export const DualLabeledSwitch = ({
    leftLabel,
    rightLabel,
    value,
    onChange,
    tooltip,
    tooltipTheme = "grapher-explanation",
    tooltipAppendTo,
    tracking,
    className,
}: DualLabeledSwitchProps): React.ReactElement => {
    const leftId = React.useId()
    const rightId = React.useId()

    return (
        <SwitchField
            className={cx("dual-labeled-switch", className)}
            isSelected={value}
            onChange={onChange}
            aria-labelledby={`${leftId} ${rightId}`}
        >
            <SwitchButton
                className="dual-labeled-switch__control"
                data-track-note={tracking}
            >
                <span
                    id={leftId}
                    className={cx("dual-labeled-switch__label", {
                        "dual-labeled-switch__label--active": !value,
                    })}
                >
                    {leftLabel}
                </span>
                <div className="dual-labeled-switch__track">
                    <div className="dual-labeled-switch__knob" />
                </div>
                <span
                    id={rightId}
                    className={cx("dual-labeled-switch__label", {
                        "dual-labeled-switch__label--active": value,
                    })}
                >
                    {rightLabel}
                </span>
            </SwitchButton>
            {tooltip && (
                <Tippy
                    content={tooltip}
                    theme={tooltipTheme}
                    placement="top"
                    appendTo={tooltipAppendTo}
                >
                    <button
                        type="button"
                        className="dual-labeled-switch__tooltip-trigger"
                        aria-label="More information about this setting"
                    >
                        <FontAwesomeIcon icon={faInfoCircle} />
                    </button>
                </Tippy>
            )}
        </SwitchField>
    )
}
