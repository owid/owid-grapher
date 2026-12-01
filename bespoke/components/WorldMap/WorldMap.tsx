import React, { memo, useMemo } from "react"
import cx from "clsx"
import type { WorldMapLayout } from "./WorldMapHelpers.js"

export interface WorldMapProps {
    layout: WorldMapLayout
    className?: string
}

export const WorldMap = memo(function WorldMap({
    layout,
    className,
}: WorldMapProps): React.ReactElement {
    const { scale, translateX, translateY } = layout.transform
    const countryPaths = useMemo(
        () =>
            layout.features.map((feature) => (
                <path
                    key={feature.id}
                    className="world-map__country"
                    d={feature.path}
                />
            )),
        [layout.features]
    )
    return (
        <svg
            className={cx("world-map", className)}
            width={layout.width}
            height={layout.height}
        >
            <g
                transform={`matrix(${scale},0,0,${scale},${translateX},${translateY})`}
            >
                <path className="world-map__sphere" d={layout.spherePath} />
                {countryPaths}
            </g>
        </svg>
    )
})
