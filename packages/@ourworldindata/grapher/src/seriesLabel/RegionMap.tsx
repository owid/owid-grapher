import React, { useMemo } from "react"
import cx from "clsx"
import { Bounds, EntityName, MapRegionName } from "@ourworldindata/utils"
import { getGeoFeaturesForMap } from "../mapCharts/GeoFeatures"
import { MAP_VIEWPORTS } from "../mapCharts/MapChartConstants"
import { InteractionState } from "../interaction/InteractionState.js"
import { GRAY_10 } from "../color/ColorConstants.js"

const NO_DATA_COLOR = GRAY_10

export function RegionMap({
    countries,
    mapRegion = MapRegionName.World,
    highlightedRegion,
    onRegionHover,
    onRegionLeave,
}: {
    countries: Map<EntityName, { region: EntityName; color: string }>
    mapRegion?: MapRegionName
    highlightedRegion?: EntityName
    onRegionHover?: (regionName: EntityName) => void
    onRegionLeave?: () => void
}): React.ReactElement {
    const features = getGeoFeaturesForMap(mapRegion)

    const viewBox = useMemo(() => {
        const mapBounds = Bounds.merge(features.map((f) => f.projBounds))
        if (mapRegion === MapRegionName.World) return mapBounds.toViewBox()

        // Zoom to the region the way the map chart does: its viewport gives the
        // center and size of the region as fractions of the whole map, and the
        // aspect ratio to show it at
        const viewport = MAP_VIEWPORTS[mapRegion]
        const regionHeight = viewport.height * mapBounds.height
        const regionWidth = viewport.width * mapBounds.width
        const width = Math.max(regionWidth, regionHeight * viewport.ratio)
        const height = width / viewport.ratio
        const centerX = mapBounds.x + viewport.x * mapBounds.width
        const centerY = mapBounds.y + viewport.y * mapBounds.height
        return new Bounds(
            centerX - width / 2,
            centerY - height / 2,
            width,
            height
        ).toViewBox()
    }, [features, mapRegion])

    return (
        <svg className="map" viewBox={viewBox} onPointerLeave={onRegionLeave}>
            {features.map((feature) => {
                const entry = countries.get(feature.id)
                return (
                    <CountryPath
                        key={feature.id}
                        path={feature.path}
                        color={entry?.color ?? NO_DATA_COLOR}
                        interaction={InteractionState.for(
                            entry?.region,
                            highlightedRegion
                        )}
                        onPointerEnter={
                            entry
                                ? () => onRegionHover?.(entry.region)
                                : onRegionLeave
                        }
                        onPointerLeave={onRegionLeave}
                    />
                )
            })}
        </svg>
    )
}

function CountryPath({
    path,
    color,
    interaction,
    onPointerEnter,
    onPointerLeave,
}: {
    path: string
    color: string
    interaction: InteractionState
    onPointerEnter?: () => void
    onPointerLeave?: () => void
}): React.ReactElement {
    return (
        <path
            className={cx({ muted: interaction.background })}
            d={path}
            fill={color}
            onPointerEnter={onPointerEnter}
            onPointerLeave={onPointerLeave}
        />
    )
}
