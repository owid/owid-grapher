import {
    DataPageDataV2,
    DataPageRelatedResearch,
    getAttributionFragmentsFromVariable,
    getAttributionShortFromVariable,
    getLastUpdatedFromVariable,
    getNextUpdateFromVariable,
    GrapherInterface,
    intersection,
    omitUndefinedValues,
    OwidVariableWithSource,
} from "@ourworldindata/utils"

export const DEFAULT_PAGE_DESCRIPTION =
    "An interactive visualization from Our World in Data."

export function processRelatedResearch(
    candidates: DataPageRelatedResearch[],
    topicTags: string[]
) {
    let relatedResearch
    if (candidates.length > 3 && topicTags.length > 0) {
        relatedResearch = candidates.filter((research) => {
            const shared = intersection(research.tags, topicTags)
            return shared.length > 0
        })
    } else relatedResearch = [...candidates]

    return relatedResearch
}
export function getDatapageDataV2(
    variableMetadata: OwidVariableWithSource,
    partialGrapherConfig: GrapherInterface,
    /**
     * Titles an indicator that has no public title in place of the chart's
     * title. Given for a chart with several indicators, whose title
     * describes all of them.
     */
    titleFallback?: string
): DataPageDataV2 {
    const lastUpdated = getLastUpdatedFromVariable(variableMetadata) ?? ""
    const nextUpdate = getNextUpdateFromVariable(variableMetadata)
    const attributionShort = getAttributionShortFromVariable(variableMetadata)
    return {
        status: "draft",
        title: variableMetadata.presentation?.titlePublic
            ? omitUndefinedValues({
                  title: variableMetadata.presentation?.titlePublic,
                  attributionShort,
                  titleVariant: variableMetadata.presentation?.titleVariant,
              })
            : {
                  title:
                      titleFallback ??
                      partialGrapherConfig.title ??
                      variableMetadata.display?.name ??
                      variableMetadata.name ??
                      "",
              },
        description: variableMetadata.description,
        // An indicator that is described only the old way is described by
        // that, as in the chart's Sources tab
        descriptionShort:
            variableMetadata.descriptionShort || variableMetadata.description,
        descriptionFromProducer: variableMetadata.descriptionFromProducer,
        attributionShort,
        titleVariant: variableMetadata.presentation?.titleVariant,
        topicTagsLinks: variableMetadata.presentation?.topicTagsLinks ?? [],
        attributions: getAttributionFragmentsFromVariable(variableMetadata),
        descriptionKey: variableMetadata.descriptionKey,
        descriptionProcessing: variableMetadata.descriptionProcessing,
        owidProcessingLevel: variableMetadata.processingLevel,
        dateRange: variableMetadata.timespan ?? "",
        lastUpdated: lastUpdated,
        nextUpdate: nextUpdate,
        relatedCharts: [],
        relatedResearch: [],
        source: variableMetadata.source,
        origins: variableMetadata.origins ?? [],
        chartConfig: partialGrapherConfig as Record<string, unknown>,
        license: partialGrapherConfig.license,
        unit: variableMetadata.display?.unit ?? variableMetadata.unit,
        unitConversionFactor: variableMetadata.display?.conversionFactor,
    }
}
