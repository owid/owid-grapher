import * as React from "react"
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"
import {
    faMinus,
    faPlus,
    faRotateLeft,
} from "@fortawesome/free-solid-svg-icons"

import type { WorldMapZoom } from "./useWorldMapZoom.js"

export function WorldMapZoomControls({
    zoom,
}: {
    zoom: WorldMapZoom
}): React.ReactElement {
    return (
        <>
            <div className="world-map-zoom-controls__zoom">
                <button
                    type="button"
                    aria-label="Zoom in"
                    className="world-map-zoom-controls__button"
                    disabled={zoom.isAtMaxZoom}
                    onClick={zoom.zoomIn}
                >
                    <FontAwesomeIcon icon={faPlus} />
                </button>
                <span className="world-map-zoom-controls__divider" />
                <button
                    type="button"
                    aria-label="Zoom out"
                    className="world-map-zoom-controls__button"
                    disabled={zoom.isAtMinZoom}
                    onClick={zoom.zoomOut}
                >
                    <FontAwesomeIcon icon={faMinus} />
                </button>
            </div>
            {!zoom.isAtMinZoom && (
                <button
                    type="button"
                    className="world-map-zoom-controls__reset"
                    onClick={zoom.reset}
                >
                    <span className="world-map-zoom-controls__reset-icon">
                        <FontAwesomeIcon icon={faRotateLeft} />
                    </span>
                    Reset
                </button>
            )}
        </>
    )
}
