import * as React from "react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { faInfoCircle } from "@fortawesome/free-solid-svg-icons"
import cx from "clsx"
import {
    Button,
    OverlayArrow,
    Tooltip,
    TooltipTrigger,
} from "react-aria-components"

interface DualLabeledSwitchProps {
    leftLabel: string
    rightLabel: string
    value: boolean
    onChange: (value: boolean) => void
    tooltip?: string
    tracking?: string
    className?: string
}

export const DualLabeledSwitch = ({
    leftLabel,
    rightLabel,
    value,
    onChange,
    tooltip,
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
                data-track-note={tracking}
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
                data-track-note={tracking}
            >
                {rightLabel}
            </span>
            {tooltip && (
                <TooltipTrigger delay={0}>
                    <Button
                        className="dual-labeled-switch__tooltip-trigger"
                        aria-label="More information about this setting"
                    >
                        <FontAwesomeIcon icon={faInfoCircle} />
                    </Button>
                    <Tooltip
                        className="react-aria-tooltip"
                        placement="top"
                        offset={8}
                    >
                        <OverlayArrow className="react-aria-tooltip__overlay-arrow">
                            <svg width={8} height={8} viewBox="0 0 8 8">
                                <path d="M0 0 L4 4 L8 0" />
                            </svg>
                        </OverlayArrow>
                        {tooltip}
                    </Tooltip>
                </TooltipTrigger>
            )}
        </div>
    )
}
