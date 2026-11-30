const TABLE_WIDTH_PX = 498
const CHART_GAP_PX = 16
export const STACKING_BREAKPOINT_PX = 950

export interface ChartLayout {
    mapWidth: number
    mapHeight: number
    tableHeight: number
}

export function computeChartLayout({
    areaWidth,
    areaHeight,
    isStacked,
}: {
    areaWidth: number
    areaHeight: number
    isStacked: boolean
}): ChartLayout {
    if (!isStacked) {
        return {
            mapWidth: areaWidth - TABLE_WIDTH_PX - CHART_GAP_PX,
            mapHeight: areaHeight,
            tableHeight: areaHeight,
        }
    }
    const mapHeight = Math.round((areaHeight - CHART_GAP_PX) / 2)
    return {
        mapWidth: areaWidth,
        mapHeight,
        tableHeight: areaHeight - CHART_GAP_PX - mapHeight,
    }
}
