import { createRoot } from "react-dom/client"
import { enableShadowDOM } from "@react-stately/flags"

import type {
    BespokeComponentMountFn,
    BespokeComponentMountOpts,
    BespokeComponentVariantsList,
    BespokeConfigSpec,
} from "owid-bespoke-types"
import StylesTarget from "vite-plugin-css-position/react"

import { ConfigFromSpec, parseConfigFromSpec } from "../../../helpers/config.js"
import { BespokeAnalyticsProvider } from "../../../hooks/useBespokeAnalytics.js"
import { EmbedOptionsProvider } from "../../../hooks/useEmbedOptions.js"

import {
    COLOR_BY_OPTIONS,
    VariantName,
    Y_SCALE_TYPES,
} from "./core/constants.js"
import { parseAspectRatio, parseFlopBound } from "./core/config.js"
import { ScatterVariant } from "./variants/ScatterVariant.js"

import "./index.scss"

// Enable react-aria's internal Shadow DOM handling paths.
// Must be called before any react-aria components render.
enableShadowDOM()

export const VARIANTS = [
    {
        name: "scatter",
        description:
            "The computation used to train each notable AI model, by publication date, colored by developer or by whether the figure was reported or estimated",
        component: ScatterVariant,
        demoConfig: {
            title: "Training compute estimates for leading AI models are very uncertain",
            startYear: "2010",
            yScale: "linear",
            showUncertainty: "true",
            aspectRatio: "2",
            hideColorBy: "true",
            note: "One floating-point operation (FLOP) is a single calculation, such as adding or multiplying two decimal numbers. About half of notable models have no compute figure and are not shown. The vertical lines are 90% uncertainty intervals from Epoch AI: depending on how well documented a model is, its true compute is likely within 3, 10, or 31 times the value shown, in either direction.",
        },
        defaultSize: "wide",
    },
] satisfies BespokeComponentVariantsList<VariantName>

export const CONFIG_SPEC = {
    title: {
        type: "string",
        default: "Computation used to train notable AI models",
        description: "Chart title",
    },
    subtitle: {
        type: "string",
        description:
            "Chart subtitle. Defaults to one explaining the current colors, which changes with them",
    },
    note: {
        type: "string",
        default:
            "One floating-point operation (FLOP) is a single calculation, such as adding or multiplying two decimal numbers. Where developers don’t report it, Epoch AI estimates training compute from model size, training data, hardware, or cost; the least-documented estimates may be off by a factor of about 30.",
        description: "Note in the chart's footer",
    },
    startYear: {
        type: "integer",
        description:
            "First year shown first. Defaults to the year of the earliest model",
    },
    endYear: {
        type: "integer",
        description:
            "Last year shown first, included in full. Defaults to the year of the latest model",
    },
    colorBy: {
        type: "enum",
        values: COLOR_BY_OPTIONS,
        default: "reporting",
        description:
            "Coloring shown first: whether the developer reported the figure or Epoch AI estimated it, or the developer",
    },
    yScale: {
        type: "enum",
        values: Y_SCALE_TYPES,
        default: "log",
        description: "Y-axis scale shown first",
    },
    yAxisMin: {
        type: "custom",
        format: "A number of FLOP, such as `1e24`, `10^24`, `10²⁴` or `3 × 10^24` (`10e24` is 10²⁵)",
        parse: parseFlopBound,
        description:
            "Bottom of the y axis. Defaults to fit the models in view on a log axis, and to 0 on a linear one",
    },
    yAxisMax: {
        type: "custom",
        format: "A number of FLOP, such as `1e27`, `10^27`, `10²⁷` or `3 × 10^27` (`10e27` is 10²⁸)",
        parse: parseFlopBound,
        description: "Top of the y axis. Defaults to fit the models in view",
    },
    aspectRatio: {
        type: "custom",
        format: "Width to height, such as `16:9`, `4:3` or `1.6`",
        parse: parseAspectRatio,
        description:
            "Shape of the chart area, at least 360px tall. Defaults to a fixed height of 600px, 480px on phones",
    },
    labeledModels: {
        type: "string",
        default:
            "GPT-6 Astra, Llama 3.1-405B, GPT-4 (Mar 2023), GPT-3 175B (davinci), AlexNet, Perceptron Mark I, Theseus",
        description:
            "Comma-separated names of the models to label, as in the data, most important first. A label that doesn't fit is dropped",
    },
    linearLabeledModels: {
        type: "string",
        default: "Grok 4, GPT-4.5, Grok 3",
        description:
            "Comma-separated names of the models to label on a linear y axis only, after those in labeledModels",
    },
    hideColorBy: {
        type: "boolean",
        description:
            "Hide the “Color by” dropdown. With a color-keyed subtitle, that subtitle becomes the legend",
    },
    hideYScaleToggle: {
        type: "boolean",
        description: "Hide the switch between a log and a linear y axis",
    },
    hideTimeline: {
        type: "boolean",
        description: "Hide the time range slider under the chart",
    },
    showUncertainty: {
        type: "boolean",
        description:
            "Show each estimate's 90% uncertainty range: within 3×, 10× or 31× either way, by Epoch AI's confidence in it. Models without a rating have none",
    },
    disableRangeReveal: {
        type: "boolean",
        description:
            "Keep uncertainty ranges cut off by the chart: a click doesn't draw them in full, and the tooltip doesn't say how far they extend. With showUncertainty only",
    },
} as const satisfies BespokeConfigSpec

export type AiTrainingComputeConfig = ConfigFromSpec<typeof CONFIG_SPEC>

export const mount: BespokeComponentMountFn = (
    container: HTMLDivElement,
    opts: BespokeComponentMountOpts
) => {
    const variant = VARIANTS.find((v) => v.name === opts.variant)
    if (!variant) {
        container.textContent = `Unknown variant: "${opts.variant}"`
        return
    }

    if (!opts.dataUrl || !opts.metadataUrl) {
        container.textContent =
            "Missing data URLs: add an entry for this bundle to the bespoke component registry"
        return
    }

    const urls = { dataUrl: opts.dataUrl, metadataUrl: opts.metadataUrl }
    const config = parseConfigFromSpec(CONFIG_SPEC, opts.config ?? {})

    const root = createRoot(container)
    root.render(
        <>
            {/* Vite-injected styles land here, inside the Shadow DOM */}
            <StylesTarget />
            <EmbedOptionsProvider options={opts.embedOptions}>
                <BespokeAnalyticsProvider onEvent={opts.onAnalyticsEvent}>
                    <variant.component config={config} urls={urls} />
                </BespokeAnalyticsProvider>
            </EmbedOptionsProvider>
        </>
    )
    return () => root.unmount()
}
