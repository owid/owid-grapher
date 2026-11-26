import { useMemo } from "react"

import { OwidDistinctColors } from "@ourworldindata/grapher/src/color/CustomSchemes.js"

import { Frame } from "../../../../components/Frame/Frame.js"
import { ChartHeader } from "../../../../components/ChartHeader/ChartHeader.js"
import { ResponsiveContainer } from "../../../../components/ResponsiveContainer/ResponsiveContainer.js"
import { WorldMap } from "../../../../components/WorldMap/WorldMap.js"
import {
    WORLD_MAP_ASPECT_RATIO,
    fitWorldMap,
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

export function WorldMapDemo({ config }: { config: ExampleConfig }) {
    return (
        <Frame className="example-world-map">
            <ChartHeader
                title={config.title}
                subtitle="This shows the shared WorldMap with a few projected cities. Scroll or pinch to zoom, drag to pan."
            />
            <div
                className="example-world-map__area"
                style={{ aspectRatio: WORLD_MAP_ASPECT_RATIO }}
            >
                <ResponsiveContainer>
                    {(dimensions) => <WorldMapWithCities {...dimensions} />}
                </ResponsiveContainer>
            </div>
        </Frame>
    )
}

function WorldMapWithCities({
    width,
    height,
}: {
    width: number
    height: number
}) {
    const fittedLayout = useMemo(
        () => fitWorldMap(width, height),
        [width, height]
    )
    const zoom = useWorldMapZoom(fittedLayout)
    const { layout } = zoom

    return (
        <div
            {...zoom.containerProps}
            className="world-map-zoom example-world-map__zoom"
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
    )
}
