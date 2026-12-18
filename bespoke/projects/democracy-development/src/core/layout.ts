import { getFacetLabelFontSize } from "@ourworldindata/grapher/src/facet/FacetChartUtils.js"

import { SINGLE_COLUMN_BREAKPOINT } from "./constants.js"

/** A panel's plot height for its width */
export function panelHeight(width: number): number {
    return Math.max(180, Math.min(300, Math.round(width * 0.62)))
}

export interface FacetLayout {
    columns: number
    /** Grapher's facet title size for a cell this big; its gap between cells is the same */
    fontSize: number
    /** Grapher scales a facet's tick labels to 0.9 of its title */
    tickFontSize: number
}

/** The panel grid laid out as Grapher lays out a faceted chart */
export function facetLayout(gridWidth: number): FacetLayout {
    const columns = gridWidth > SINGLE_COLUMN_BREAKPOINT ? 2 : 1
    // The gap depends on the font size and the cell size on the gap: start from the largest size, then settle.
    let fontSize = 15
    for (let i = 0; i < 2; i++) {
        const cellWidth = (gridWidth - fontSize * (columns - 1)) / columns
        fontSize = getFacetLabelFontSize({
            cellWidth,
            cellHeight: panelHeight(cellWidth) + 2 * fontSize,
        })
    }
    return {
        columns,
        fontSize,
        tickFontSize: Math.round(0.9 * fontSize * 10) / 10,
    }
}
