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
    "living-planet-index": {
        scriptUrl: "/living-planet-index/index.js",
        dataUrl: "biodiversity/latest/living_planet_database",
        metadataFilename: "living-planet-database.metadata.json",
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
