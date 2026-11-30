import { useMemo, useState } from "react"

import { WorldMap } from "../../../../components/WorldMap/WorldMap.js"
import {
    IDENTITY_ZOOM_TRANSFORM,
    fitWorldMap,
    worldMapViewToZoomTransform,
    zoomTransformToWorldMapView,
    type WorldMapView,
    type WorldMapZoomTransform,
} from "../../../../components/WorldMap/WorldMapHelpers.js"
import { WorldMapZoomControls } from "../../../../components/WorldMap/WorldMapZoomControls.js"
import { useWorldMapZoom } from "../../../../components/WorldMap/useWorldMapZoom.js"

import { MAX_MAP_ZOOM } from "../core/constants.js"
import type { Population } from "../core/livingPlanetDataHelpers.js"
import { DotLayer } from "./DotLayer.js"
import { placeDots } from "./dotLayerHelpers.js"

export function LivingPlanetMap({
    width,
    height,
    populations,
    initialView,
    onViewChange,
}: {
    width: number
    height: number
    populations: readonly Population[]
    initialView: WorldMapView | undefined
    onViewChange: (view: WorldMapView) => void
}): React.ReactElement {
    const fittedLayout = useMemo(
        () => fitWorldMap(width, height),
        [width, height]
    )
    const dotsInDrawOrder = useMemo(
        () => placeDots(populations, fittedLayout),
        [populations, fittedLayout]
    )
    const [zoomTransform, setZoomTransform] = useState<WorldMapZoomTransform>(
        () =>
            initialView
                ? worldMapViewToZoomTransform(
                      fittedLayout,
                      initialView,
                      MAX_MAP_ZOOM
                  )
                : IDENTITY_ZOOM_TRANSFORM
    )
    const zoom = useWorldMapZoom(fittedLayout, {
        maxScale: MAX_MAP_ZOOM,
        zoomTransform,
        onZoomTransformChange: (next) => {
            setZoomTransform(next)
            onViewChange(zoomTransformToWorldMapView(fittedLayout, next))
        },
    })

    return (
        <div
            {...zoom.containerProps}
            className="world-map-zoom living-planet-index-map"
            style={{ ...zoom.containerProps.style, width, height }}
        >
            <WorldMap layout={zoom.layout} />
            <DotLayer
                width={width}
                height={height}
                dotsInDrawOrder={dotsInDrawOrder}
                zoomTransform={zoomTransform}
            />
            <WorldMapZoomControls zoom={zoom} />
        </div>
    )
}
