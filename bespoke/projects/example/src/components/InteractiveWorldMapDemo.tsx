import { useMemo, useState } from "react"
import { useParentSize } from "@visx/responsive"

import { OwidDistinctColors } from "@ourworldindata/grapher/src/color/CustomSchemes.js"

import { Frame } from "../../../../components/Frame/Frame.js"
import { ChartHeader } from "../../../../components/ChartHeader/ChartHeader.js"
import { WorldMap } from "../../../../components/WorldMap/WorldMap.js"
import {
    IDENTITY_ZOOM_TRANSFORM,
    WORLD_MAP_ASPECT_RATIO,
    fitWorldMap,
    type GeoBounds,
    type WorldMapZoomTransform,
} from "../../../../components/WorldMap/WorldMapHelpers.js"
import {
    WorldMapResetButton,
    WorldMapZoomButtons,
} from "../../../../components/WorldMap/WorldMapZoomControls.js"
import { useWorldMapZoom } from "../../../../components/WorldMap/useWorldMapZoom.js"

import { WORLD_MAP_DEMO_CITIES } from "../core/constants.js"

import "./InteractiveWorldMapDemo.scss"

const REGIONS: { name: string; geoBounds: GeoBounds }[] = [
    {
        name: "Africa",
        geoBounds: { west: -18, south: -35, east: 52, north: 38 },
    },
    {
        name: "Europe",
        geoBounds: { west: -25, south: 35, east: 45, north: 71 },
    },
    {
        name: "South America",
        geoBounds: { west: -82, south: -56, east: -34, north: 13 },
    },
]

export function InteractiveWorldMapDemo() {
    const { parentRef, width } = useParentSize()
    return (
        <Frame className="example-interactive-world-map">
            <ChartHeader
                title="Interactive world map"
                subtitle="The shared WorldMap with useWorldMapZoom. Scroll or pinch to zoom, drag to pan, or jump to a region."
            />
            <div ref={parentRef}>
                {width > 0 && <InteractiveWorldMapWithCities width={width} />}
            </div>
        </Frame>
    )
}

function InteractiveWorldMapWithCities({ width }: { width: number }) {
    const height = width / WORLD_MAP_ASPECT_RATIO
    const fittedLayout = useMemo(
        () => fitWorldMap(width, height),
        [width, height]
    )
    const [zoomTransform, setZoomTransform] = useState<WorldMapZoomTransform>(
        IDENTITY_ZOOM_TRANSFORM
    )
    const zoom = useWorldMapZoom(fittedLayout, {
        zoomTransform,
        onZoomTransformChange: setZoomTransform,
    })
    const { layout } = zoom

    return (
        <>
            <div className="example-interactive-world-map__regions">
                <button
                    type="button"
                    className="example-interactive-world-map__region-button"
                    onClick={zoom.reset}
                >
                    World
                </button>
                {REGIONS.map((region) => (
                    <button
                        key={region.name}
                        type="button"
                        className="example-interactive-world-map__region-button"
                        onClick={() => zoom.zoomToBounds(region.geoBounds)}
                    >
                        {region.name}
                    </button>
                ))}
            </div>
            <div
                {...zoom.containerProps}
                className="world-map-zoom example-interactive-world-map__zoom"
                style={{ ...zoom.containerProps.style, height }}
            >
                <WorldMap layout={layout} />
                <svg
                    className="example-interactive-world-map__cities"
                    width={layout.width}
                    height={layout.height}
                >
                    {WORLD_MAP_DEMO_CITIES.map((city) => {
                        const [x, y] = layout.projectToContainer(
                            city.longitude,
                            city.latitude
                        )
                        return (
                            <circle
                                key={city.name}
                                cx={x}
                                cy={y}
                                r={4}
                                fill={OwidDistinctColors.Maroon}
                            >
                                <title>{city.name}</title>
                            </circle>
                        )
                    })}
                </svg>
                <WorldMapZoomButtons zoom={zoom} />
                {!zoom.isAtMinZoom && (
                    <WorldMapResetButton onClick={zoom.reset} />
                )}
            </div>
        </>
    )
}
