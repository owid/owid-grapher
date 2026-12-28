import * as _ from "lodash-es"
import { lastOfNonEmptyArray, Color } from "@ourworldindata/utils"
import { ColorRamp, ColorSchemeInterface } from "@ourworldindata/types"
import {
    BinsAroundMidpoint,
    getRampColors,
    getRampColorsAroundMidpoint,
} from "./ColorRamp"
import { shiftLightness, toOklab } from "./Oklab"

/** How many colors to offer if we pick from a ramp one color at a time */
const DEFAULT_NUM_RAMP_COLORS = 9

const REPEATED_COLOR_LIGHTNESS_SHIFT = 0.14

/** Repeats the given colors in lighter or darker shades until there are enough */
function repeatColorsInOtherShades(
    colors: Color[],
    numColors: number
): Color[] {
    return _.range(numColors).map((index) => {
        const color = colors[index % colors.length]
        const round = Math.floor(index / colors.length)
        if (round === 0) return color

        // Shift dark colors up and light colors down in the second round, the
        // other way around in the third round, and further with every two rounds
        const [lightness] = toOklab(color)
        const direction = (lightness < 0.65 ? 1 : -1) * (round % 2 ? 1 : -1)
        const distance = Math.ceil(round / 2) * REPEATED_COLOR_LIGHTNESS_SHIFT
        return shiftLightness(color, direction * distance)
    })
}

/**
 * A color scheme is either a ramp, i.e. a gradient that can provide any number
 * of colors, or categorical, i.e. one or more lists of distinct colors.
 */
export class ColorScheme {
    readonly name: string
    readonly colorMap?: Record<string, Color>
    readonly ramp?: ColorRamp
    /** Lists of distinct colors, indexed by their length. Empty for ramps. */
    readonly colorSets: Color[][] = []

    constructor(scheme: ColorSchemeInterface) {
        this.name = scheme.displayName ?? scheme.name
        this.colorMap = scheme.colorMap
        this.ramp = scheme.ramp
        scheme.colorSets?.forEach((set) => (this.colorSets[set.length] = set))
    }

    get isDistinct(): boolean {
        return this.ramp === undefined
    }

    get isDiverging(): boolean {
        return this.ramp?.type === "diverging"
    }

    /** All colors to choose from when the number of needed colors is unknown */
    get palette(): Color[] {
        if (this.ramp) return getRampColors(this.ramp, DEFAULT_NUM_RAMP_COLORS)
        return lastOfNonEmptyArray(this.colorSets)
    }

    private getDistinctColors(numColors: number): Color[] {
        const smallestSufficientSet = this.colorSets.find(
            (set) => set && set.length >= numColors
        )
        if (smallestSufficientSet)
            return smallestSufficientSet.slice(0, numColors)

        const { palette } = this
        // Schemes with a single color are meant to use the same color throughout
        if (palette.length === 1) return Array(numColors).fill(palette[0])
        return repeatColorsInOtherShades(palette, numColors)
    }

    getColors(numColors: number): Color[] {
        return this.ramp
            ? getRampColors(this.ramp, numColors)
            : this.getDistinctColors(numColors)
    }

    /**
     * Like `getColors`, but makes sure that a diverging scheme changes sides at
     * the midpoint. Has no effect on other schemes.
     */
    getColorsAroundMidpoint(bins: BinsAroundMidpoint): Color[] {
        if (this.ramp?.type === "diverging")
            return getRampColorsAroundMidpoint(this.ramp, bins)

        const numMidpointBins = bins.hasMidpointBin ? 1 : 0
        return this.getColors(bins.numBelow + numMidpointBins + bins.numAbove)
    }

    getUniqValueColorMap(
        uniqValues: any[],
        inverseOrder?: boolean
    ): Map<number, string> {
        const colors = this.getColors(uniqValues.length) || []
        if (inverseOrder) colors.reverse()

        // We want to display same values using the same color, e.g. two values of 100 get the same shade of green
        // Therefore, we create a map from all possible (unique) values to the corresponding color
        const colorByValue = new Map<number, Color>()
        uniqValues.forEach((value, index) =>
            colorByValue.set(value, colors[index])
        )
        return colorByValue
    }
}
