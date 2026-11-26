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
import { WorldMapZoomControls } from "../../../../components/WorldMap/WorldMapZoomControls.js"
import { useWorldMapZoom } from "../../../../components/WorldMap/useWorldMapZoom.js"

import type { ExampleConfig } from "../index.js"

import "./WorldMapDemo.scss"

const CITIES = [
    { name: "Nairobi", longitude: 36.82, latitude: -1.29 },
    { name: "Singapore", longitude: 103.82, latitude: 1.35 },
    { name: "São Paulo", longitude: -46.63, latitude: -23.55 },
    { name: "Reykjavík", longitude: -21.94, latitude: 64.15 },
    { name: "Wellington", longitude: 174.78, latitude: -41.29 },
    { name: "Los Angeles", longitude: -118.24, latitude: 34.05 },
    { name: "Frankfurt am Main", longitude: 8.68, latitude: 50.11 },
]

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

export function WorldMapDemo({ config }: { config: ExampleConfig }) {
    const { parentRef, width } = useParentSize()
    return (
        <Frame className="example-world-map">
            <ChartHeader
                title={config.title}
                subtitle="This shows the shared WorldMap with a few projected cities. Scroll or pinch to zoom, drag to pan."
            />
            <div ref={parentRef}>
                {width > 0 && <WorldMapWithCities width={width} />}
            </div>
        </Frame>
    )
}

function WorldMapWithCities({ width }: { width: number }) {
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
            <div className="example-world-map__regions">
                <button
                    type="button"
                    className="example-world-map__region-button"
                    onClick={zoom.reset}
                >
                    World
                </button>
                {REGIONS.map((region) => (
                    <button
                        key={region.name}
                        type="button"
                        className="example-world-map__region-button"
                        onClick={() => zoom.zoomToBounds(region.geoBounds)}
                    >
                        {region.name}
                    </button>
                ))}
            </div>
            <div
                {...zoom.containerProps}
                className="world-map-zoom example-world-map__zoom"
                style={{ ...zoom.containerProps.style, height }}
            >
                <WorldMap layout={layout} />
                <svg
                    className="example-world-map__cities"
                    width={layout.width}
                    height={layout.height}
                >
                    {CITIES.map((city) => {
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
                <WorldMapZoomControls zoom={zoom} />
            </div>
        </>
    )
}
