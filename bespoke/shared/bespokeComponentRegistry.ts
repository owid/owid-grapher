import type { BespokeComponentDefinition } from "./bespokeComponentTypes.ts"

export const BESPOKE_COMPONENT_REGISTRY: Record<
    string,
    BespokeComponentDefinition
> = {
    "ai-training-compute": {
        scriptUrl: "/ai-training-compute/index.js",
        dataUrl: "artificial_intelligence/latest/ai_training_compute",
        metadataFilename: "ai-training-compute.metadata.json",
    },
    "causes-of-death": {
        scriptUrl: "/causes-of-death/index.js",
        dataUrl: "ihme_gbd/latest/gbd_treemap_json",
        metadataFilename: "causes-of-death.metadata.json",
    },
    "deforestation-trade": {
        scriptUrl: "/deforestation-trade/index.js",
        dataUrl: "forests/latest/deforestation_trade",
        metadataFilename: "deforestation-trade.metadata.json",
    },
    "democracy-development": {
        scriptUrl: "/democracy-development/index.js",
        dataUrl: "democracy/latest/democracy_development",
        metadataFilename: "democracy-development.metadata.json",
    },
    demography: {
        scriptUrl: "/demography/index.js",
        dataUrl: "un_wpp/latest/demography",
        metadataFilename: "demography.metadata.json",
    },
    "food-supply-chain": {
        scriptUrl: "/food-supply-chain/index.js",
        dataUrl: "faostat/latest/food_supply_chain_scl",
        metadataFilename: "food-supply-chain.metadata.json",
    },
    "food-trade": {
        scriptUrl: "/food-trade/index.js",
        dataUrl: "faostat/latest/food_trade",
        metadataFilename: "food-trade.metadata.json",
    },
    "income-distribution": {
        scriptUrl: "/income-distribution/index.js",
        dataUrl: "poverty_inequality/latest/income_distribution",
        metadataFilename: "income-distribution.metadata.json",
        variants: {
            // The walkthroughs' rail takes the first two of the component's
            // twelve columns down to 960px viewports and is gone below
            // (TutorialVariant.tsx), so the chart spans columns 4–13, then 2–13
            tutorial: {
                metadataBoxColumns:
                    "col-start-4 span-cols-10 col-md-start-2 span-md-cols-12",
            },
        },
    },
    migration: {
        scriptUrl: "/migration/index.js",
        dataUrl: "un_migration/latest/migration_stock_flows_json",
        metadataFilename: "migration-stock-flows.metadata.json",
    },
    "migrant-demographics": {
        scriptUrl: "/migrant-demographics/index.js",
        dataUrl: "un_migration/latest/migrant_demographics",
        metadataFilename: "migrant-demographics.metadata.json",
    },
}
