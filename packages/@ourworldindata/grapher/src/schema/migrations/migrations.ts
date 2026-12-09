// Schema migrations
//
// To add a migration: write `migrateFromNNNToMMM`, which rewrites a config's content from
// version NNN to MMM and nothing else, then add its `"NNN"` entry to `MIGRATION_STEPS`.

import {
    type MigratableConfig,
    createSchemaForVersion,
    getNextSchemaVersion,
    type OutdatedSchemaVersion,
    type SchemaVersion,
} from "./helpers"
import {
    DimensionProperty,
    isIndicatorDimension,
    type OwidChartDimensionInterface,
} from "@ourworldindata/types"
import { getIndicatorColumnSlug } from "../../chart/ChartDimension"
type MigrationStep = (config: MigratableConfig) => void

// see https://github.com/owid/owid-grapher/commit/26f2a0d1790c71bdda7e12f284ca552945d2f6ef
const migrateFrom001To002 = (config: MigratableConfig): void => {
    delete config.selectedData
}

// see https://github.com/owid/owid-grapher/commit/4525ad81fb7064709ffab83677a8b0354b324dfb
const migrateFrom002To003 = (config: MigratableConfig): void => {
    if (config.hideTitleAnnotation !== undefined) {
        const hide = config.hideTitleAnnotation
        config.hideAnnotationFieldsInTitle = {
            entity: hide,
            time: hide,
            changeInPrefix: hide,
        }
    }
    delete config.hideTitleAnnotation
}

// see https://github.com/owid/owid-grapher/commit/1776721253cf61d7f1e24ebadeaf7a7ca2f43ced
const migrateFrom003To004 = (config: MigratableConfig): void => {
    delete config.data
}

// see https://github.com/owid/owid-grapher/commit/1d67de3174764a413bc5055fbdf34efb2b49e079
const migrateFrom004To005 = (config: MigratableConfig): void => {
    delete config.hideLinesOutsideTolerance
}

const migrateFrom005To006 = (config: MigratableConfig): void => {
    const { type, hasChartTab } = config

    if (hasChartTab === false) config.chartTypes = []
    else if (type !== undefined) config.chartTypes = [type]

    delete config.type
    delete config.hasChartTab
}

const migrateFrom006To007 = (config: MigratableConfig): void => {
    // rename map.projection to map.region
    if (config.map?.projection) {
        config.map.region = config.map.projection
        delete config.map.projection
    }
}

const migrateFrom007To008 = (config: MigratableConfig): void => {
    // remove colorScale.customNumericMinValue, merge it into colorScale.customNumericValues
    if (config.map?.colorScale?.customNumericValues) {
        config.map.colorScale.customNumericValues = [
            config.map.colorScale.customNumericMinValue ?? 0,
            ...config.map.colorScale.customNumericValues,
        ]
    }
    if (config.map?.colorScale?.customNumericMinValue !== undefined) {
        delete config.map.colorScale.customNumericMinValue
    }

    if (config.colorScale?.customNumericValues) {
        config.colorScale.customNumericValues = [
            config.colorScale.customNumericMinValue ?? 0,
            ...config.colorScale.customNumericValues,
        ]
    }
    if (config.colorScale?.customNumericMinValue !== undefined) {
        delete config.colorScale.customNumericMinValue
    }
}

const migrateFrom008To009 = (config: MigratableConfig): void => {
    if ((config.map?.colorScale?.binningStrategy ?? "manual") !== "manual") {
        config.map.colorScale.binningStrategy = "auto"
    }

    if (config.map?.colorScale?.binningStrategyBinCount !== undefined) {
        delete config.map.colorScale.binningStrategyBinCount
    }

    if ((config.colorScale?.binningStrategy ?? "manual") !== "manual") {
        config.colorScale.binningStrategy = "auto"
    }

    if (config.colorScale?.binningStrategyBinCount !== undefined) {
        delete config.colorScale.binningStrategyBinCount
    }
}

const migrateFrom009To010 = (config: MigratableConfig): void => {
    if (config.hideLegend !== undefined)
        config.hideSeriesLabels = config.hideLegend
    delete config.hideLegend
}

const migrateFrom010To011 = (config: MigratableConfig): void => {
    // Drop the deprecated yearIsDay flag in favor of timeInterval
    for (const dimension of config.dimensions ?? []) {
        const display = dimension.display
        if (!display) continue
        if (
            display.yearIsDay === true &&
            (display.timeInterval === undefined ||
                display.timeInterval === null)
        )
            display.timeInterval = "day"
        delete display.yearIsDay
    }
}

const migrateFrom011To012 = (config: MigratableConfig): void => {
    // The Gates Ventures logo option was removed; fall back to the OWID logo.
    // Set it explicitly rather than deleting the key, so a child that overrode
    // its parent's logo keeps overriding it
    if (config.logo === "gv+owid") config.logo = "owid"
}

const migrateFrom012To013 = (config: MigratableConfig): void => {
    delete config.isPublished
}

const migrateFrom013To014 = (config: MigratableConfig): void => {
    const mapColumnSlug = config.map?.columnSlug
    if (mapColumnSlug === undefined) return
    delete config.map.columnSlug

    const dimensions: OwidChartDimensionInterface[] | undefined =
        config.dimensions
    if (!dimensions) return
    if (dimensions.some((dim) => dim.property === DimensionProperty.map)) return

    const firstYDimension = dimensions.find(
        (dim) => dim.property === DimensionProperty.y
    )
    const mapsDefaultColumn =
        firstYDimension !== undefined &&
        getDimensionColumnSlug(firstYDimension) === mapColumnSlug
    if (mapsDefaultColumn) return

    const mappedDimension = dimensions.find(
        (dim) => getDimensionColumnSlug(dim) === mapColumnSlug
    )
    if (!mappedDimension) return

    dimensions.push(toMapDimension(mappedDimension))
}

const MIGRATION_STEPS: Record<OutdatedSchemaVersion, MigrationStep> = {
    "001": migrateFrom001To002,
    "002": migrateFrom002To003,
    "003": migrateFrom003To004,
    "004": migrateFrom004To005,
    "005": migrateFrom005To006,
    "006": migrateFrom006To007,
    "007": migrateFrom007To008,
    "008": migrateFrom008To009,
    "009": migrateFrom009To010,
    "010": migrateFrom010To011,
    "011": migrateFrom011To012,
    "012": migrateFrom012To013,
    "013": migrateFrom013To014,
}

/** Applies the step for `version`, restamps `$schema` and returns the new version */
export const runMigration = (
    config: MigratableConfig,
    version: OutdatedSchemaVersion
): SchemaVersion => {
    MIGRATION_STEPS[version](config)
    const nextVersion = getNextSchemaVersion(version)
    config.$schema = createSchemaForVersion(nextVersion)
    return nextVersion
}

const getDimensionColumnSlug = (
    dimension: OwidChartDimensionInterface
): string =>
    isIndicatorDimension(dimension)
        ? getIndicatorColumnSlug(dimension)
        : dimension.slug

const toMapDimension = (
    dimension: OwidChartDimensionInterface
): OwidChartDimensionInterface => {
    const { variableId, targetYear, slug } = dimension
    if (variableId === undefined)
        return { property: DimensionProperty.map, slug }
    if (targetYear === undefined)
        return { property: DimensionProperty.map, variableId }
    return { property: DimensionProperty.map, variableId, targetYear }
}
