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
import { EmbedOptionsProvider } from "../../../hooks/useEmbedOptions.js"

import { INDEX_KEYS, VariantName } from "./core/types.js"
import { ScatterVariant } from "./variants/ScatterVariant.js"

import "./index.scss"

// Enable react-aria's internal Shadow DOM handling paths.
// Must be called before any react-aria components render.
enableShadowDOM()

export const VARIANTS = [
    {
        name: "scatter",
        description:
            "Four scatter panels of development (incomes, child survival, poverty, education) against a democracy index, one year at a time",
        component: ScatterVariant,
        demoConfig: { countries: "Sweden, India, China" },
        demoEmbedOptions: { urlSync: true },
        defaultSize: "widest",
    },
] satisfies BespokeComponentVariantsList<VariantName>

export const CONFIG_SPEC = {
    title: {
        type: "string",
        description:
            "Chart title. Defaults to a question that names the year shown, which changes with it",
    },
    subtitle: {
        type: "string",
        description:
            "Chart subtitle. Defaults to one describing the democracy index shown, which changes with it",
    },
    index: {
        type: "enum",
        values: INDEX_KEYS,
        default: "libdem",
        description:
            "Democracy index shown first: V-Dem's Liberal Democracy Index (libdem), V-Dem's Electoral Democracy Index (electdem) or Freedom House's total score (fh)",
    },
    year: {
        type: "integer",
        description:
            "Year shown first. Defaults to the latest year with GDP data for at least 100 countries; a year the index doesn't cover moves to the nearest one it does",
    },
    countries: {
        type: "string",
        description:
            "Comma-separated names of the countries labeled in every panel, as in the data",
    },
    sizeByPopulation: {
        type: "boolean",
        description: "Size the bubbles by population",
    },
    showSmallCountries: {
        type: "boolean",
        description: "Show countries with fewer than 500,000 people",
    },
    dynamicTriangles: {
        type: "boolean",
        description:
            "Experimental: size each panel's empty-corner triangle to the year's data, rather than a fixed size per index",
    },
    hideControls: {
        type: "boolean",
        description:
            "Hide the controls box: the index dropdown, country picker, settings and time slider",
    },
} as const satisfies BespokeConfigSpec

export type DemocracyDevelopmentConfig = ConfigFromSpec<typeof CONFIG_SPEC>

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
                <variant.component config={config} urls={urls} />
            </EmbedOptionsProvider>
        </>
    )
    return () => root.unmount()
}
