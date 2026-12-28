import { rgb } from "d3-color"
import { Color } from "@ourworldindata/types"

/**
 * A color in OKLab, a color space in which equal distances look about equally
 * different. `L` is lightness (0 = black, 1 = white), `a` runs from green to
 * red, and `b` from blue to yellow. See https://bottosson.github.io/posts/oklab/
 */
export type OklabColor = readonly [L: number, a: number, b: number]

type RgbChannels = [r: number, g: number, b: number]

const srgbToLinear = (channel: number): number =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4

const linearToSrgb = (channel: number): number =>
    channel <= 0.0031308
        ? channel * 12.92
        : 1.055 * channel ** (1 / 2.4) - 0.055

/** Accepts any CSS color that d3-color can parse. Opacity is dropped. */
export function toOklab(color: Color): OklabColor {
    const parsed = rgb(color)
    const r = srgbToLinear(parsed.r / 255)
    const g = srgbToLinear(parsed.g / 255)
    const b = srgbToLinear(parsed.b / 255)

    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)

    return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ]
}

/** Channels are outside of [0, 1] if the screen can't display the color */
function toLinearRgb([L, a, b]: OklabColor): RgbChannels {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3

    return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ]
}

const GAMUT_TOLERANCE = 1e-4

const isInSrgbGamut = (color: OklabColor): boolean =>
    toLinearRgb(color).every(
        (channel) =>
            channel >= -GAMUT_TOLERANCE && channel <= 1 + GAMUT_TOLERANCE
    )

/** Desaturates a color until it can be displayed. Keeps lightness and hue. */
function clampChromaToSrgb(color: OklabColor): OklabColor {
    if (isInSrgbGamut(color)) return color

    const [L, a, b] = color
    let inGamut = 0
    let outOfGamut = 1
    for (let i = 0; i < 20; i++) {
        const chromaFactor = (inGamut + outOfGamut) / 2
        if (isInSrgbGamut([L, a * chromaFactor, b * chromaFactor]))
            inGamut = chromaFactor
        else outOfGamut = chromaFactor
    }
    return [L, a * inGamut, b * inGamut]
}

export function oklabToHex(color: OklabColor): Color {
    const [r, g, b] = toLinearRgb(clampChromaToSrgb(color)).map(
        (channel) => linearToSrgb(Math.min(1, Math.max(0, channel))) * 255
    )
    return rgb(r, g, b).formatHex()
}

export const oklabDistance = (from: OklabColor, to: OklabColor): number =>
    Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2])

/** Makes a color lighter (positive delta) or darker (negative delta) */
export function shiftLightness(color: Color, delta: number): Color {
    const [L, a, b] = toOklab(color)
    return oklabToHex([Math.min(1, Math.max(0, L + delta)), a, b])
}
