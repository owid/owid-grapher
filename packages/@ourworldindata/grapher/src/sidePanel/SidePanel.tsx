import * as React from "react"
import cx from "clsx"
import { faAnglesRight } from "@fortawesome/free-solid-svg-icons"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import { Bounds } from "@ourworldindata/utils"
import { GRAPHER_SIDE_PANEL_CLASS } from "../core/GrapherConstants.js"

export const SidePanel = ({
    bounds,
    onCollapse,
    children,
}: {
    bounds: Bounds
    /** If given, the panel shows a button that collapses it */
    onCollapse?: () => void
    children: React.ReactNode
}) => {
    return (
        <div
            className={cx(GRAPHER_SIDE_PANEL_CLASS, {
                [`${GRAPHER_SIDE_PANEL_CLASS}--collapsible`]: !!onCollapse,
            })}
            style={{
                width: bounds.width,
                height: bounds.height,
            }}
        >
            {children}
            {onCollapse && (
                <button
                    type="button"
                    className={`${GRAPHER_SIDE_PANEL_CLASS}__collapse`}
                    onClick={onCollapse}
                    aria-label="Hide this panel"
                    title="Hide this panel"
                >
                    <FontAwesomeIcon icon={faAnglesRight} />
                </button>
            )}
        </div>
    )
}
