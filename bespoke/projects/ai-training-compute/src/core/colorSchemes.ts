import { GRAY_50 } from "@ourworldindata/grapher/src/color/ColorConstants.js"

import { AiModel, ColorBy } from "./constants.js"

interface ColorScheme {
    /** Label in the "Color by" dropdown */
    label: string
    /** Groups in legend order, with the colors the multidim uses */
    groups: {
        name: string
        color: string
        /** A light background for labels in this group's color */
        backgroundColor?: string
        /**
         * The words in the default subtitle that describe this group; a
         * subtitle with every group's phrase colors them in place of a legend
         */
        phrase?: string
    }[]
    groupOf: (model: AiModel) => string | undefined
}

/** The reporting group for figures the developer published */
export const REPORTED_BY_DEVELOPER = "Reported by the developer"

export const COLOR_SCHEMES: Record<ColorBy, ColorScheme> = {
    reporting: {
        label: "Reported or estimated",
        groups: [
            {
                name: REPORTED_BY_DEVELOPER,
                color: "#4C6A9C",
                backgroundColor: "#eaedf3", // the color at 12% on white
                phrase: "directly reported by the developer",
            },
            {
                name: "Estimated by Epoch AI",
                color: "#996D36",
                backgroundColor: "#f3ede7", // the color at 12% on white
                phrase: "indirectly estimated by Epoch AI",
            },
        ],
        groupOf: (model) => model.reporting,
    },
    developer: {
        label: "Developer",
        groups: [
            { name: "OpenAI", color: "#10A37F" },
            { name: "Google", color: "#4285F4" },
            { name: "Meta", color: "#8E44AD" },
            { name: "Anthropic", color: "#D97757" },
            { name: "xAI", color: "#1F1F1F" },
            { name: "Other", color: "#b9bdc4" },
        ],
        groupOf: (model) => model.developer,
    },
}

export function getColor(colorBy: ColorBy, model: AiModel): string {
    const group = COLOR_SCHEMES[colorBy].groupOf(model)
    return (
        COLOR_SCHEMES[colorBy].groups.find((g) => g.name === group)?.color ??
        GRAY_50
    )
}

/** The light background for labels in the model's color, if its group has one */
export function getBackgroundColor(
    colorBy: ColorBy,
    model: AiModel
): string | undefined {
    const group = COLOR_SCHEMES[colorBy].groupOf(model)
    return COLOR_SCHEMES[colorBy].groups.find((g) => g.name === group)
        ?.backgroundColor
}
