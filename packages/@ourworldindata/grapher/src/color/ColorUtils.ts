import * as _ from "lodash-es"
import { Color } from "@ourworldindata/types"
import { rgb, color, RGBColor } from "d3-color"
import { oklabToHex, toOklab } from "./Oklab"

export function getLeastUsedColor(
    availableColors: Color[],
    usedColors: Color[]
): Color | undefined {
    // If there are unused colors, return the first available
    const unusedColors = _.difference(availableColors, usedColors)
    if (unusedColors.length > 0) return unusedColors[0]

    // If all colors are used, we want to count the times each color is used, and use the most
    // unused one.
    const colorCounts = Object.entries(_.groupBy(usedColors)).map(
        ([color, arr]): any[] => [color, arr.length]
    )
    const mostUnusedColor = _.minBy(colorCounts, ([, count]) => count) as [
        string,
        number,
    ]
    return mostUnusedColor[0]
}

// Taken from https://github.com/Qix-/color/blob/594a9af778f9a89541510bd1ae24061c82f24693/index.js#L287-L292
function getYiq(rgb: RGBColor): number {
    // YIQ equation from http://24ways.org/2010/calculating-color-contrast
    return (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000
}

export function calculateLightnessScore(colorHex: Color): number | undefined {
    const rgb = color(colorHex)?.rgb()
    if (!rgb) return undefined
    const yiq = getYiq(rgb)
    return yiq / 255
}

export function isDarkColor(colorSpecifier: string): boolean | undefined {
    const rgb = color(colorSpecifier)?.rgb()
    if (!rgb) return undefined
    return getYiq(rgb) < 128
}

/**
 * Lowers the lightness of a color until its YIQ brightness is at or below the
 * target. Keeps the hue.
 */
function darkenColorToTargetYiq(
    colorSpecifier: Color,
    targetYiq: number
): Color {
    const c = color(colorSpecifier)?.rgb()
    if (!c) return colorSpecifier
    if (getYiq(c) <= targetYiq) return c.formatHex()

    const [lightness, a, b] = toOklab(colorSpecifier)
    let darkEnough = 0
    let tooLight = lightness
    for (let i = 0; i < 12; i++) {
        const middle = (darkEnough + tooLight) / 2
        const candidate = rgb(oklabToHex([middle, a, b]))
        if (getYiq(candidate) <= targetYiq) darkEnough = middle
        else tooLight = middle
    }
    return oklabToHex([darkEnough, a, b])
}

export function darkenColorForLine(colorHex: Color): Color {
    return darkenColorToTargetYiq(colorHex, 170)
}

export function darkenColorForText(colorHex: Color): Color {
    return darkenColorToTargetYiq(colorHex, 125)
}

export function darkenColorForHighContrastText(colorHex: Color): Color {
    return darkenColorToTargetYiq(colorHex, 105)
}
